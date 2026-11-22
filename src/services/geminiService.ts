import { Building, OptimizationResult, SimulationConfig, WindMetrics } from '../types';

const STORAGE_KEY = 'aero_astana_gemini_key';

export function getApiKey(): string {
  // Check localStorage first, then fallback to Vite environment variable
  const localKey = localStorage.getItem(STORAGE_KEY);
  if (localKey && localKey.trim()) return localKey.trim();

  const envKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (envKey && typeof envKey === 'string' && envKey.trim()) {
    return envKey.trim();
  }

  return '';
}

export function saveApiKey(key: string): void {
  if (key && key.trim()) {
    localStorage.setItem(STORAGE_KEY, key.trim());
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function hasApiKey(): boolean {
  return getApiKey().length > 0;
}

/**
 * Call Google Gemini 1.5/2.0 API for deep aerodynamic and architectural urban audit
 */
export async function analyzeWithGemini(
  buildings: Building[],
  config: SimulationConfig,
  metrics: WindMetrics
): Promise<Partial<OptimizationResult> | null> {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  const prompt = `
Ты ведущий эксперт по градостроительной климатологии и аэродинамике жилых комплексов в условиях сурового степного климата города Астаны (Казахстан).
Проанализируй текущую конфигурацию зданий жилого комплекса:
- Скорость фонового степного ветра: ${config.windSpeed} м/с.
- Направление ветра: ${config.windDirection}° (в Астане преобладают юго-западные бураны 225° и северо-восточные ветра 45°).
- Количество зданий/корпусов: ${buildings.length}.
- Замеренная пиковая скорость в коридорах (эффект Вентури): ${metrics.maxVelocity} м/с.
- Коэффициент ускорения Вентури: x${metrics.venturiAccelerationFactor}.
- Средняя скорость во дворе: ${metrics.avgCourtyardVelocity} м/с.
- Доля зоны дискомфорта и сдувания (>12 м/с): ${metrics.highRiskAreaPercentage}%.
- Текущий индекс пешеходного комфорта (по шкале Лоусона): ${metrics.comfortScore}/100.

Дай профессиональное экспертное заключение и конкретные предложения по оптимизации планировки (аэродинамический поворот корпусов, посадка ветрозащитных лесополос из ели и вяза, установка ветроотражающих экранов-дефлекторов на входах во дворы).

Верни ответ СТРОГО в формате валидного JSON без markdown-оберток (\`\`\`json):
{
  "summary": "Краткое экспертное заключение (2-3 предложения) о причинах сквозняков и путях решения",
  "recommendations": [
    {
      "title": "Название меры",
      "category": "greenery" | "orientation" | "baffle",
      "impact": "high" | "medium",
      "description": "Подробное объяснение",
      "speedReductionEstimate": "-35%"
    }
  ]
}
`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      console.warn('Gemini API call failed with status:', response.status);
      return null;
    }

    const data = await response.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) return null;

    const parsed = JSON.parse(candidateText);
    return {
      summary: parsed.summary,
      suggestions: parsed.recommendations?.map((r: any, idx: number) => ({
        id: `gemini-sug-${idx}`,
        title: r.title,
        category: r.category || 'greenery',
        impact: r.impact || 'high',
        description: r.description,
        speedReductionEstimate: r.speedReductionEstimate || '-30%',
        applied: true,
      })),
    };
  } catch (err) {
    console.error('Error in analyzeWithGemini:', err);
    return null;
  }
}
