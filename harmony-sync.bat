@echo off
setlocal
pushd "%~dp0" || exit /b 1
call npm run harmony:sync
set "sync_exit=%errorlevel%"
popd
exit /b %sync_exit%
