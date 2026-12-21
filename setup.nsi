Unicode true
RequestExecutionLevel user
!include "MUI2.nsh"
!ifdef TEST
!define PRODUCT "Luma-QA113"
OutFile "dist\Luma-Setup-Test.exe"
!else
!define PRODUCT "Luma"
OutFile "dist\Luma-Setup-1.13.exe"
!endif
Name "${PRODUCT} 1.13"
InstallDir "$LOCALAPPDATA\Programs\${PRODUCT}"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT}"
!define MUI_ICON "assets\icon.ico"
!define MUI_UNICON "assets\icon.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Luma.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "English"
Section
 SetOutPath "$INSTDIR"
 File /oname=Luma.exe "dist\Luma.exe"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\${PRODUCT}.lnk" "$INSTDIR\Luma.exe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "${PRODUCT}"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.13.0"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Luma.exe"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegDWORD HKCU "${KEY}" "NoModify" 1
 WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd
Section "Uninstall"
 Delete "$INSTDIR\Luma.exe"
 Delete "$INSTDIR\Uninstall.exe"
 Delete "$SMPROGRAMS\${PRODUCT}.lnk"
 DeleteRegKey HKCU "${KEY}"
 RMDir "$INSTDIR"
SectionEnd
