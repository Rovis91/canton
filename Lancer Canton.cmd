@echo off
rem Lanceur de Canton : sert le jeu construit sur cette machine et l'ouvre dans le navigateur.
chcp 65001 >nul
title Canton
cd /d "%~dp0"
set "ADRESSE=http://localhost:4173/"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable sur cette machine : le jeu ne peut pas se lancer.
  echo A rapporter tel quel : "Node.js introuvable".
  goto :attendre
)

rem Deja lance, peut-etre depuis un autre dossier : on l'arrete, pour ne jamais rouvrir une autre version.
netstat -ano | findstr /R /C:":4173 .*LISTENING" >nul
if errorlevel 1 goto :lancer
curl.exe -s --max-time 3 "%ADRESSE%" | findstr /C:"Canton" >nul
if errorlevel 1 (
  echo Un autre programme occupe deja l'adresse du jeu : ferme-le, puis relance.
  echo A rapporter tel quel : "port 4173 pris".
  goto :attendre
)
echo Un Canton tourne deja : je l'arrete et je lance celui de ce dossier.
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /R /C:":4173 .*LISTENING"') do taskkill /F /PID %%P >nul 2>nul

:lancer

if not exist "node_modules\vite\" (
  echo Les bibliotheques du projet manquent : je les remets en place.
  echo Une seule fois, quelques minutes, connexion a internet necessaire.
  call npm ci
  if errorlevel 1 goto :echec
)

rem Toujours reconstruit : le jeu servi est celui du dossier, jamais une version precedente.
echo Je prepare le jeu, un instant.
call npm run build
if errorlevel 1 (
  if not exist "dist\index.html" goto :echec
  echo La preparation a echoue : je lance la derniere version preparee.
  echo A rapporter tel quel : "preparation echouee", avec les lignes ci-dessus.
)

echo.
echo Canton s'ouvre dans ton navigateur : %ADRESSE%
echo Laisse cette fenetre ouverte pendant que tu joues. Ferme-la pour arreter.
echo.
call npx vite preview --host --port 4173 --strictPort --bypass-lock --open
if not errorlevel 1 exit /b 0
echo.
echo Canton est arrete. Si tu viens de le relancer, ferme cette fenetre : le jeu continue dans la nouvelle.
echo Sinon, copie les lignes ci-dessus et rapporte-les telles quelles.
goto :attendre

:echec
echo.
echo Le jeu n'a pas pu se lancer. Copie les lignes ci-dessus et rapporte-les telles quelles.
:attendre
pause
exit /b 1
