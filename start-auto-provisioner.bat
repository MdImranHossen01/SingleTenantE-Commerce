@echo off
title JIA Pixel Auto-Provisioner Worker
cd /d D:\project\SingleTenant-Master
echo Starting JIA Pixel Auto-Provisioner Worker...
node scripts/auto-provision-worker.js
pause
