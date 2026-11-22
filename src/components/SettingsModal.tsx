import React, { useState, useEffect } from 'react';
import { Key, X, Check, ExternalLink, ShieldCheck, AlertCircle, Eye, EyeOff, Sparkles, Map, Info } from 'lucide-react';
import { getAppSettings, saveAppSettings, MapProvider } from '../services/settingsService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeySaved: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onKeySaved }) => {
  const [activeTab, setActiveTab] = useState<'gemini' | 'map'>('map');

  // Form states
  const [geminiKey, setGeminiKey] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  const [mapProvider, setMapProvider] = useState<MapProvider>('cartodb');
  const [twoGisKey, setTwoGisKey] = useState('');
  const [mapboxToken, setMapboxToken] = useState('');

  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      const s = getAppSettings();
      setGeminiKey(s.geminiApiKey);
      setMapProvider(s.mapProvider);
      setTwoGisKey(s.twoGisKey);
      setMapboxToken(s.mapboxToken);
      setTestStatus('idle');
      setStatusMessage('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    saveAppSettings({
      geminiApiKey: geminiKey,
      mapProvider,
      twoGisKey,
      mapboxToken,
    });
    onKeySaved();
    onClose();
  };

  const handleTestGemini = async () => {
    if (!geminiKey.trim()) {
      setTestStatus('error');
      setStatusMessage('Введите ключ Gemini для проверки');
      return;
    }

    setTestStatus('testing');
    setStatusMessage('Проверка ключа в Google AI Studio...');

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey.trim()}`
      );
      if (res.ok) {
        setTestStatus('success');
        setStatusMessage('Ключ Gemini валиден и готов к работе!');
      } else {
        setTestStatus('error');
        setStatusMessage(`Ошибка (HTTP ${res.status}): проверьте правильность ключа Gemini.`);
      }
    } catch {
      setTestStatus('error');
      setStatusMessage('Не удалось соединиться с сервером Gemini.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/30 flex items-center justify-center">
              <Key className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Управление API-ключами</h2>
              <span className="text-xs text-sky-400 font-medium">Карта Астаны и ИИ-Оптимизатор</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switchers */}
        <div className="flex border-b border-slate-800 bg-slate-950/50 px-6 pt-2 gap-2 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('map')}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-all ${
              activeTab === 'map'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Карта Астаны (2GIS / OSM / Mapbox)</span>
          </button>

          <button
            onClick={() => setActiveTab('gemini')}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-all ${
              activeTab === 'gemini'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>ИИ Gemini</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {activeTab === 'map' && (
            <div className="space-y-4">
              {/* Info notice about free map */}
              <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-3.5 text-xs text-slate-300 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed text-[11px]">
                  <strong className="text-emerald-300 block mb-0.5">Карта уже работает без API-ключа!</strong>
                  По умолчанию встроена открытая карта <strong>OpenStreetMap / CartoDB</strong> и шлюз зданий <strong>Overpass API</strong>. Они бесплатны и не требуют никаких ключей и регистрации.
                </div>
              </div>

              {/* Provider Selection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-200 block">
                  Выберите провайдера карты:
                </label>

                <div className="grid grid-cols-1 gap-2 text-xs">
                  {/* CartoDB / OSM */}
                  <label
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      mapProvider === 'cartodb'
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="mapProvider"
                        value="cartodb"
                        checked={mapProvider === 'cartodb'}
                        onChange={() => setMapProvider('cartodb')}
                        className="accent-sky-500"
                      />
                      <div>
                        <span className="font-semibold block text-slate-100">OpenStreetMap / CartoDB</span>
                        <span className="text-[10px] text-slate-400">Бесплатно • Ключ не нужен (рекомендуется)</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                      Работает
                    </span>
                  </label>

                  {/* 2GIS */}
                  <label
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      mapProvider === '2gis'
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="mapProvider"
                        value="2gis"
                        checked={mapProvider === '2gis'}
                        onChange={() => setMapProvider('2gis')}
                        className="accent-sky-500"
                      />
                      <div>
                        <span className="font-semibold block text-slate-100">2GIS API (Карты Казахстана)</span>
                        <span className="text-[10px] text-slate-400">Официальные тайлы 2GIS для Астаны</span>
                      </div>
                    </div>
                    <a
                      href="https://dev.2gis.kz/"
                      target="_blank"
                      rel="noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="text-[10px] text-sky-400 hover:underline flex items-center gap-0.5"
                    >
                      dev.2gis.kz <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </label>

                  {/* Mapbox */}
                  <label
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      mapProvider === 'mapbox'
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="mapProvider"
                        value="mapbox"
                        checked={mapProvider === 'mapbox'}
                        onChange={() => setMapProvider('mapbox')}
                        className="accent-sky-500"
                      />
                      <div>
                        <span className="font-semibold block text-slate-100">Mapbox Dark / Satellite</span>
                        <span className="text-[10px] text-slate-400">Высокодетализированная векторная основа</span>
                      </div>
                    </div>
                    <a
                      href="https://account.mapbox.com/"
                      target="_blank"
                      rel="noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="text-[10px] text-sky-400 hover:underline flex items-center gap-0.5"
                    >
                      mapbox.com <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </label>
                </div>
              </div>

              {/* Input for 2GIS key if selected */}
              {mapProvider === '2gis' && (
                <div className="space-y-1.5 pt-1 animate-fade-in">
                  <label className="text-xs font-semibold text-slate-300 block">
                    Ключ 2GIS API (Tiles / SDK Key):
                  </label>
                  <input
                    type="text"
                    value={twoGisKey}
                    onChange={e => setTwoGisKey(e.target.value)}
                    placeholder="Вставьте ключ от dev.2gis.kz"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-sky-500"
                  />
                  <span className="text-[10px] text-slate-500 block">
                    Получить можно в личном кабинете на dev.2gis.kz или platform.2gis.ru (раздел «Ключи API»).
                  </span>
                </div>
              )}

              {/* Input for Mapbox token if selected */}
              {mapProvider === 'mapbox' && (
                <div className="space-y-1.5 pt-1 animate-fade-in">
                  <label className="text-xs font-semibold text-slate-300 block">
                    Mapbox Access Token:
                  </label>
                  <input
                    type="text"
                    value={mapboxToken}
                    onChange={e => setMapboxToken(e.target.value)}
                    placeholder="pk.eyJ1..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-sky-500"
                  />
                  <span className="text-[10px] text-slate-500 block">
                    Публичный токен из аккаунта Mapbox (начинается на <code className="text-sky-300">pk.</code>).
                  </span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'gemini' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Google Gemini API Key:</span>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-400 hover:text-sky-300 flex items-center gap-1 font-normal text-[11px] underline underline-offset-2"
                  >
                    <span>Получить бесплатно</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </label>

                <div className="relative">
                  <input
                    type={showGeminiKey ? 'text' : 'password'}
                    value={geminiKey}
                    onChange={e => {
                      setGeminiKey(e.target.value);
                      setTestStatus('idle');
                    }}
                    placeholder="AIzaSy..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-sky-500 pr-20"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowGeminiKey(!showGeminiKey)}
                      className="p-1.5 text-slate-400 hover:text-slate-200 rounded"
                    >
                      {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {testStatus !== 'idle' && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    testStatus === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : testStatus === 'error'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                      : 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                  }`}
                >
                  {testStatus === 'success' && <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />}
                  {testStatus === 'error' && <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />}
                  {testStatus === 'testing' && <div className="w-4 h-4 border-2 border-sky-400 border-t-transparent rounded-full animate-spin shrink-0" />}
                  <span>{statusMessage}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleTestGemini}
                disabled={testStatus === 'testing' || !geminiKey.trim()}
                className="text-xs text-sky-400 hover:text-sky-300 underline font-medium"
              >
                Проверить соединение с Gemini
              </button>
            </div>
          )}

          {/* Environment Variable Hint */}
          <div className="text-[11px] text-slate-500 bg-slate-950/40 p-3 rounded-xl border border-slate-800/60 leading-relaxed">
            💡 Все ключи также можно задать в файле <code className="text-slate-300 bg-slate-800 px-1 py-0.5 rounded">.env</code> (см. пример в <code className="text-slate-300 bg-slate-800 px-1 py-0.5 rounded">.env.example</code>).
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
          >
            Отмена
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-white shadow-lg shadow-sky-500/25 transition-all flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Сохранить настройки</span>
          </button>
        </div>
      </div>
    </div>
  );
};
