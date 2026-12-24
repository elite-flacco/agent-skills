param(
    [string]$SourceRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
)

$ErrorActionPreference = 'Stop'

$ManifestPath = Join-Path $SourceRoot 'manifest.json'
$Manifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
$Failures = New-Object System.Collections.Generic.List[string]
$AllowedFrontmatterKeys = @('name', 'description')
$KebabCase = '^[a-z0-9]+(?:-[a-z0-9]+)*$'
$AuxiliaryNames = @(
    'readme',
    'readme.md',
    'changelog',
    'changelog.md',
    'installation_guide',
    'installation_guide.md'
)

function Test-Mojibake([string]$Text) {
    foreach ($Char in $Text.ToCharArray()) {
        $Code = [int][char]$Char
        if ($Code -eq 0x00E2 -or $Code -eq 0x00F0 -or $Code -eq 0x00C3 -or $Code -eq 0x00C2 -or $Code -eq 0xFFFD) {
            return $true
        }
    }

    return $false
}

function Get-SkillName($Skill) {
    if ($Skill -is [string]) {
        return $Skill
    }

    return $Skill.name
}

function Get-SkillSource($Skill) {
    if ($Skill -is [string]) {
        return Join-Path 'skills' $Skill
    }

    return Join-Path 'skills' $Skill.source
}

function Get-LineCount([string]$Text) {
    if ([string]::IsNullOrEmpty($Text)) {
        return 0
    }

    $Normalized = $Text -replace "`r`n", "`n"
    $Lines = $Normalized -split "`n"
    if ($Lines[-1] -eq '') {
        return $Lines.Length - 1
    }

    return $Lines.Length
}

function ConvertFrom-SkillFrontmatter([string]$Text) {
    $Match = [regex]::Match($Text, '(?s)^---\r?\n(.*?)\r?\n---(?:\r?\n|$)')
    if (-not $Match.Success) {
        return $null
    }

    $Fields = @{}
    $Keys = New-Object System.Collections.Generic.List[string]
    foreach ($Line in ($Match.Groups[1].Value -split '\r?\n')) {
        if ([string]::IsNullOrWhiteSpace($Line)) {
            continue
        }

        $Parts = [regex]::Match($Line, '^([A-Za-z0-9_-]+):\s*(.*)$')
        if (-not $Parts.Success) {
            return @{ Error = "Invalid frontmatter line: $Line" }
        }

        $Key = $Parts.Groups[1].Value
        $Value = $Parts.Groups[2].Value.Trim()
        if (
            ($Value.StartsWith('"') -and $Value.EndsWith('"')) -or
            ($Value.StartsWith("'") -and $Value.EndsWith("'"))
        ) {
            $Value = $Value.Substring(1, $Value.Length - 2)
        }

        $Keys.Add($Key) | Out-Null
        $Fields[$Key] = $Value
    }

    return @{
        Fields = $Fields
        Keys = $Keys
    }
}

if ($Manifest.PSObject.Properties.Name -contains 'sourceRoot') {
    $Failures.Add('manifest.json must not contain machine-specific sourceRoot.')
}

foreach ($Skill in $Manifest.managedSkills) {
    $SkillName = Get-SkillName $Skill
    $SkillSource = Get-SkillSource $Skill
    $TargetPath = Join-Path $SourceRoot $SkillSource
    $SkillFile = Join-Path $TargetPath 'SKILL.md'
    $SourceLeaf = Split-Path -Leaf $SkillSource

    if ($SourceLeaf -ne $SkillName) {
        $Failures.Add("Manifest source leaf '$SourceLeaf' must match skill name '$SkillName'.")
    }

    if ($SkillName -notmatch $KebabCase) {
        $Failures.Add("Skill name must be kebab-case: $SkillName")
    }

    if (-not (Test-Path -LiteralPath $SkillFile)) {
        $Failures.Add("Missing SKILL.md: $SkillFile")
        continue
    }

    $SkillText = [IO.File]::ReadAllText($SkillFile, [Text.Encoding]::UTF8)
    if (Test-Mojibake $SkillText) {
        $Failures.Add("Potential mojibake in SKILL.md; check for corrupted UTF-8 marker characters: $SkillFile")
    }

    $Parsed = ConvertFrom-SkillFrontmatter $SkillText
    if ($null -eq $Parsed) {
        $Failures.Add("SKILL.md is missing YAML frontmatter: $SkillFile")
    } elseif ($Parsed.Error) {
        $Failures.Add("$($Parsed.Error): $SkillFile")
    } else {
        $ExtraKeys = @($Parsed.Keys | Where-Object { $AllowedFrontmatterKeys -notcontains $_ })
        $MissingKeys = @($AllowedFrontmatterKeys | Where-Object { $Parsed.Keys -notcontains $_ })
        if ($MissingKeys.Count -gt 0) {
            $Failures.Add("SKILL.md frontmatter missing $($MissingKeys -join ', '): $SkillFile")
        }
        if ($ExtraKeys.Count -gt 0) {
            $Failures.Add("SKILL.md frontmatter has unsupported keys ($($ExtraKeys -join ', ')): $SkillFile")
        }
        if ($Parsed.Keys.Count -ne (@($Parsed.Keys | Select-Object -Unique).Count)) {
            $Failures.Add("SKILL.md frontmatter has duplicate keys: $SkillFile")
        }
        $NameValue = [string]$Parsed.Fields['name']
        if ($Parsed.Keys -contains 'name' -and [string]::IsNullOrWhiteSpace($NameValue)) {
            $Failures.Add("SKILL.md frontmatter name is empty: $SkillFile")
        } elseif ($NameValue -and $NameValue -ne $SkillName) {
            $Failures.Add("SKILL.md name does not match manifest name '$SkillName': $SkillFile")
        }
        if ($NameValue -and $NameValue -notmatch $KebabCase) {
            $Failures.Add("SKILL.md name must be kebab-case: $SkillFile")
        }

        $Description = [string]$Parsed.Fields['description']
        if ($Parsed.Keys -contains 'description' -and [string]::IsNullOrWhiteSpace($Description)) {
            $Failures.Add("SKILL.md frontmatter description is empty: $SkillFile")
        } elseif ($Description -and -not $Description.StartsWith('Use when')) {
            $Failures.Add("SKILL.md description must start with `"Use when`": $SkillFile")
        }
        if ($Description.Length -gt 1024) {
            $Failures.Add("SKILL.md description exceeds 1024 characters: $SkillFile")
        }
    }

    $Structured = @(Get-ChildItem -LiteralPath $TargetPath -Force | Where-Object { $_.Name -ne 'SKILL.md' }).Count -gt 0
    $MaxLines = if ($Structured) { 149 } else { 199 }
    $Lines = Get-LineCount $SkillText
    if ($Lines -gt $MaxLines) {
        $Kind = if ($Structured) { 'structured' } else { 'simple' }
        $Failures.Add("SKILL.md has $Lines lines; $Kind skills must stay under $($MaxLines + 1): $SkillFile")
    }

    foreach ($File in Get-ChildItem -LiteralPath $TargetPath -Recurse -File -Force) {
        $Relative = $File.FullName.Substring($TargetPath.Length).TrimStart('\', '/')
        $RelativeUnix = $Relative.Replace('\', '/')
        if ($RelativeUnix -eq 'templates' -or $RelativeUnix.StartsWith('templates/')) {
            continue
        }
        if ($AuxiliaryNames -contains $File.Name.ToLowerInvariant()) {
            $Failures.Add("Auxiliary file is not allowed in a skill folder: $($File.FullName)")
        }
    }
}

if ($Failures.Count -gt 0) {
    $Failures | ForEach-Object { Write-Error $_ }
    exit 1
}

Write-Host "Validated $($Manifest.managedSkills.Count) managed skills."
