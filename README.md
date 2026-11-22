# AeroCity-Astana

**AeroCity-Astana** — вычислительная система для автоматического анализа и оптимизации городской застройки Астаны по критерию ветрового комфорта и безопасности пешеходов.

## Структура репозитория

```
├── AeroCity-Astana_Project_Plan.md  # Мастер-план и архитектурная спецификация (v2.0)
├── requirements.txt                  # Зависимости Python (FastAPI, PyTorch, Shapely, pymoo, etc.)
├── data/
│   ├── wind_rose/                   # Роза ветров Астаны (Казгидромет: 16 румбов с весами)
│   │   └── astana_wind_rose.json
│   └── presets/                     # Готовые тестовые кварталы Астаны в GeoJSON
│       ├── astana_left_bank_towers.geojson
│       └── astana_perimeter_courtyard.geojson
├── ml/
│   ├── dataset/
│   │   └── rasterizer.py            # Растеризация, Signed Distance Field и поворот в канонический поток
│   └── export/                      # Экспорт ONNX моделей (unet_flow.onnx)
├── physics/
│   ├── classifier.py                # Детерминированный классификатор (Venturi / Downwash / Corner Streams)
│   └── comfort.py                   # Оценка комфорта по нормам Lawson & NEN 8100
├── optimizer/
│   └── ga_optimizer.py              # Генетический алгоритм с климатически-взвешенным фитнесом
├── server/
│   └── app.py                       # REST API (FastAPI) с эндпоинтами /predict, /optimize, /presets
└── frontend/
    └── index.html                   # 3D веб-дашборд (Three.js + GPU Wind Particles)
```

## Быстрый запуск

### 1. Установка окружения Python
```bash
pip install -r requirements.txt
```

### 2. Запуск бэкенд-сервера
```bash
uvicorn server.app:app --reload --port 8000
```
Документация Swagger UI будет доступна по адресу: [http://localhost:8000/docs](http://localhost:8000/docs).

### 3. Запуск веб-интерфейса
Откройте файл `frontend/index.html` в любом современном веб-браузере (или через Live Server / `python -m http.server 3000`).

---

## Ключевые возможности
1. **Каноническое вращение потока:** нейросеть обучается только на одном направлении обтекания (+X), что в 16 раз снижает потребность в CFD-симуляциях.
2. **2D-векторный вывод ($U_x, U_y$):** обеспечивает как расчет $MVR$, так и физически корректную адвекцию частиц ветра в веб-интерфейсе.
3. **Объяснимый ИИ:** классификация зон ускорения на три физических механизма с практическими рекомендациями для архитектора.
4. **Климатически-взвешенный GA:** оптимизация компоновки зданий минимизирует интегральный риск с учетом реальной розы ветров Астаны (преобладание W и SW ветров).
