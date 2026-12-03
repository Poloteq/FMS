; Instalator FMS (per-user, bez uprawnien administratora)
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "LogicLib.nsh"

!define APP "FMS"
!define VERSION "1.4.0"
!define EXE "FMS.exe"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\pl.czarek.fms"

Name "${APP}"
OutFile "..\dist\FMS-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
InstallDirRegKey HKCU "Software\${APP}" "InstallDir"
RequestExecutionLevel user
BrandingText "FMS ${VERSION}"

VIProductVersion "1.4.0.0"
VIAddVersionKey /LANG=1045 "ProductName" "FMS"
VIAddVersionKey /LANG=1045 "FileDescription" "Instalator FMS"
VIAddVersionKey /LANG=1045 "CompanyName" "polotek"
VIAddVersionKey /LANG=1045 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1045 "LegalCopyright" "polotek"

!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Uruchom FMS"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Polish"

Function .onInit
  ; zamknij dzialajacy FMS przed aktualizacja
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
FunctionEnd

Section "FMS"
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "..\dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Odinstaluj FMS.exe"

  CreateShortcut "$DESKTOP\FMS.lnk" "$INSTDIR\${EXE}"
  CreateDirectory "$SMPROGRAMS\FMS"
  CreateShortcut "$SMPROGRAMS\FMS\FMS.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$SMPROGRAMS\FMS\Odinstaluj FMS.lnk" "$INSTDIR\Odinstaluj FMS.exe"

  WriteRegStr HKCU "Software\${APP}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "FMS"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "polotek"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Odinstaluj FMS.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1

  ; aktualizacja z poziomu FMS (instalator uruchomiony z /S) - uruchom nowa wersje od razu
  ${If} ${Silent}
    Exec '"$INSTDIR\${EXE}"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Delete "$DESKTOP\FMS.lnk"
  RMDir /r "$SMPROGRAMS\FMS"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegKey HKCU "Software\${APP}"
  ; konta i loginy (folder AppData\Roaming\FMS) zostaja - mozna je usunac recznie
SectionEnd
