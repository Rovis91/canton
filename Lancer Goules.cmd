@echo off
rem Lanceur de la page des goules : la construit, la sert sur cette machine et l'ouvre dans le navigateur.
rem Elle a sa propre adresse (4188) : elle ne gene ni "Lancer Canton.cmd" (4173) ni "Lancer Echantillon.cmd" (4183).
chcp 65001 >nul
title Canton - goules
cd /d "%~dp0"
set "ADRESSE=http://localhost:4188/goules.html"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable sur cette machine : la page des goules ne peut pas se lancer.
  echo A rapporter tel quel : "Node.js introuvable".
  goto :attendre
)

rem Deja lance : on rouvre seulement le navigateur, a la meme adresse.
netstat -ano | findstr /R /C:":4188 .*LISTENING" >nul
if errorlevel 1 goto :lancer
curl.exe -s --max-time 3 "%ADRESSE%" | findstr /C:"les goules" >nul
if errorlevel 1 (
  echo Un autre programme occupe deja l'adresse de la page des goules : ferme-le, puis relance.
  echo A rapporter tel quel : "port 4188 pris".
  goto :attendre
)
echo La page des goules tourne deja : j'ouvre le navigateur.
start "" "%ADRESSE%"
exit /b 0

:lancer

if not exist "node_modules\vite\" (
  echo Les bibliotheques du projet manquent : je les remets en place.
  echo Une seule fois, quelques minutes, connexion a internet necessaire.
  call npm ci
  if errorlevel 1 goto :echec
)

rem Toujours reconstruite : la page servie est celle du dossier, jamais une version precedente.
echo Je prepare la page des goules, un instant.
call npm run goules
if errorlevel 1 (
  if not exist "dist-goules\goules.html" goto :echec
  echo La preparation a echoue : je lance la derniere version preparee.
  echo A rapporter tel quel : "preparation echouee", avec les lignes ci-dessus.
)

echo.
echo La page des goules s'ouvre dans ton navigateur : %ADRESSE%
echo Laisse cette fenetre ouverte pendant que tu regardes. Ferme-la pour arreter.
echo.
call npx vite preview --config vite.goules.config.ts --port 4188 --strictPort --open /goules.html
if errorlevel 1 goto :echec
exit /b 0

:echec
echo.
echo La page des goules n'a pas pu se lancer. Copie les lignes ci-dessus et rapporte-les telles quelles.
:attendre
pause
exit /b 1
