FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY engine.py equations.py plots.py systems.py main.py test_engine.py test_equations.py test_plots.py test_systems.py ./
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
