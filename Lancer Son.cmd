@echo off
rem Lanceur de la page d'ecoute (E3, son) : la construit, la sert sur cette machine et l'ouvre dans le navigateur.
rem Elle a sa propre adresse (4185) : elle ne gene ni "Lancer Canton.cmd" (4173) ni "Lancer Echantillon.cmd" (4183).
chcp 65001 >nul
title Canton - page d'ecoute
cd /d "%~dp0"
set "ADRESSE=http://localhost:4185/son.html"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable sur cette machine : la page d'ecoute ne peut pas se lancer.
  echo A rapporter tel quel : "Node.js introuvable".
  goto :attendre
)

rem Deja lance : on rouvre seulement le navigateur, a la meme adresse.
netstat -ano | findstr /R /C:":4185 .*LISTENING" >nul
if errorlevel 1 goto :lancer
curl.exe -s --max-time 3 "%ADRESSE%" | findstr /C:"Canton" >nul
if errorlevel 1 (
  echo Un autre programme occupe deja l'adresse de la page d'ecoute : ferme-le, puis relance.
  echo A rapporter tel quel : "port 4185 pris".
  goto :attendre
)
echo La page d'ecoute tourne deja : j'ouvre le navigateur.
start "" "%ADRESSE%"
exit /b 0

:lancer

if not exist "node_modules\vite\" (
  echo Les bibliotheques du projet manquent : je les remets en place.
  echo Une seule fois, quelques minutes, connexion a internet necessaire.
  call npm ci
  if errorlevel 1 goto :echec
)

rem Toujours reconstruit : la page servie est celle du dossier, jamais une version precedente.
echo Je prepare la page d'ecoute, un instant.
call npm run son
if errorlevel 1 (
  if not exist "dist-son\son.html" goto :echec
  echo La preparation a echoue : je lance la derniere version preparee.
  echo A rapporter tel quel : "preparation echouee", avec les lignes ci-dessus.
)

echo.
echo La page d'ecoute s'ouvre dans ton navigateur : %ADRESSE%
echo Laisse cette fenetre ouverte pendant que tu ecoutes. Ferme-la pour arreter.
echo.
call npx vite preview --config vite.son.config.ts --port 4185 --strictPort --open /son.html
if errorlevel 1 goto :echec
exit /b 0

:echec
echo.
echo La page d'ecoute n'a pas pu se lancer. Copie les lignes ci-dessus et rapporte-les telles quelles.
:attendre
pause
exit /b 1
