@echo off
setlocal enabledelayedexpansion
title CivicConnect 2.0 - AI Vision Microservice (Port 8000)

cd /d "%~dp0"
echo ========================================================================
echo   CivicConnect 2.0 - CLIP ViT-B/32 AI Microservice Launcher
echo ========================================================================
echo Working directory: %CD%

set "VENV_PYTHON=%CD%\.venv311\Scripts\python.exe"
set "VENV_ACTIVATE=%CD%\.venv311\Scripts\activate.bat"

if not exist "%VENV_PYTHON%" (
    echo [ERROR] Python 3.11 virtual environment not found at:
    echo         %VENV_PYTHON%
    echo.
    echo System Python 3.14 is incompatible with pinned PyTorch/CLIP wheels.
    echo Please create the isolated Python 3.11 environment using:
    echo   uv venv .venv311 --python 3.11
    echo   uv pip install --python .venv311\Scripts\python.exe -r requirements.txt
    echo.
    pause
    exit /b 1
)

call "%VENV_ACTIVATE%"
if errorlevel 1 (
    echo [ERROR] Failed to activate virtual environment: %VENV_ACTIVATE%
    pause
    exit /b 1
)

echo [1/3] Checking Python runtime...
python --version
if errorlevel 1 (
    echo [ERROR] Python executable failed to respond.
    pause
    exit /b 1
)

echo [2/3] Verifying FastAPI, Uvicorn, PyTorch, TorchVision, Transformers, Pillow, NumPy...
python -c "import fastapi, uvicorn, multipart, PIL, numpy, torch, torchvision, transformers; print('[OK] Dependencies verified:', 'torch='+torch.__version__, 'transformers='+transformers.__version__, 'fastapi='+fastapi.__version__)"
if errorlevel 1 (
    echo.
    echo [ERROR] One or more required AI dependencies failed to import!
    echo Try reinstalling dependencies inside .venv311:
    echo   .venv311\Scripts\python.exe -m pip install -r requirements.txt
    echo.
    pause
    exit /b 1
)

echo [3/3] Starting FastAPI AI Service on http://127.0.0.1:8000 ...
echo       Health endpoint : http://127.0.0.1:8000/health
echo       Classify endpoint: http://127.0.0.1:8000/classify
echo.

python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --log-level info
if errorlevel 1 (
    echo.
    echo [ERROR] Uvicorn exited unexpectedly with error code %ERRORLEVEL%.
    pause
    exit /b %ERRORLEVEL%
)

endlocal
