@echo off
rem Lanceur de l'echantillon de style (E3) : le construit, le sert sur cette machine et l'ouvre dans le navigateur.
rem Il a sa propre adresse (4183) : il ne gene pas "Lancer Canton.cmd" (4173), les deux peuvent tourner ensemble.
chcp 65001 >nul
title Canton - echantillon
cd /d "%~dp0"
set "ADRESSE=http://localhost:4183/echantillon.html"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable sur cette machine : l'echantillon ne peut pas se lancer.
  echo A rapporter tel quel : "Node.js introuvable".
  goto :attendre
)

rem Deja lance : on rouvre seulement le navigateur, a la meme adresse.
netstat -ano | findstr /R /C:":4183 .*LISTENING" >nul
if errorlevel 1 goto :lancer
curl.exe -s --max-time 3 "%ADRESSE%" | findstr /C:"Canton" >nul
if errorlevel 1 (
  echo Un autre programme occupe deja l'adresse de l'echantillon : ferme-le, puis relance.
  echo A rapporter tel quel : "port 4183 pris".
  goto :attendre
)
echo L'echantillon tourne deja : j'ouvre le navigateur.
start "" "%ADRESSE%"
exit /b 0

:lancer

if not exist "node_modules\vite\" (
  echo Les bibliotheques du projet manquent : je les remets en place.
  echo Une seule fois, quelques minutes, connexion a internet necessaire.
  call npm ci
  if errorlevel 1 goto :echec
)

rem Toujours reconstruit : l'echantillon servi est celui du dossier, jamais une version precedente.
echo Je prepare l'echantillon, un instant.
call npm run echantillon
if errorlevel 1 (
  if not exist "dist-echantillon\echantillon.html" goto :echec
  echo La preparation a echoue : je lance la derniere version preparee.
  echo A rapporter tel quel : "preparation echouee", avec les lignes ci-dessus.
)

echo.
echo L'echantillon s'ouvre dans ton navigateur : %ADRESSE%
echo Laisse cette fenetre ouverte pendant que tu regardes. Ferme-la pour arreter.
echo.
call npx vite preview --config vite.echantillon.config.ts --port 4183 --strictPort --open /echantillon.html
if errorlevel 1 goto :echec
exit /b 0

:echec
echo.
echo L'echantillon n'a pas pu se lancer. Copie les lignes ci-dessus et rapporte-les telles quelles.
:attendre
pause
exit /b 1
