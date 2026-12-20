import React, { useCallback, useEffect, useState } from 'react';
import { Cloud, CloudRain, CloudSun, RefreshCw, Sun, Wind, WifiOff } from 'lucide-react';
import { formatClockTime } from '../lib/format';
import { Badge } from '../components/ui/Badge';

interface WeatherSpot {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

const WEATHER_SPOTS: WeatherSpot[] = [
  { id: 'merinja', name: 'মেরিনজা ভ্যালি', lat: 21.7466, lng: 92.1948 },
  { id: 'coxs', name: 'কক্সবাজার শহর', lat: 21.4397, lng: 92.0096 },
  { id: 'inani', name: 'ইনানী বিচ', lat: 21.2275, lng: 92.0430 },
  { id: 'patuartek', name: 'পাটুয়ারটেক বিচ', lat: 21.1819, lng: 92.0482 }
];

interface SpotForecast {
  spot: WeatherSpot;
  tempC: number;
  windKmh: number;
  rainChance: number;
  weatherCode: number;
  daily: Array<{
    date: string;
    maxC: number;
    minC: number;
    rainProb: number;
  }>;
}

function weatherLabel(code: number): { label: string; icon: 'sun' | 'partly' | 'cloud' | 'rain' } {
  if (code === 0) return { label: 'পরিষ্কার আকাশ', icon: 'sun' };
  if (code <= 2) return { label: 'আংশিক মেঘলা', icon: 'partly' };
  if (code <= 48) return { label: 'মেঘলা / কুয়াশা', icon: 'cloud' };
  return { label: 'বৃষ্টির সম্ভাবনা', icon: 'rain' };
}

function WeatherIcon({ type }: { type: 'sun' | 'partly' | 'cloud' | 'rain' }) {
  if (type === 'sun') return <Sun className="h-7 w-7 text-amber-300" />;
  if (type === 'partly') return <CloudSun className="h-7 w-7 text-cyan-300" />;
  if (type === 'rain') return <CloudRain className="h-7 w-7 text-blue-300" />;
  return <Cloud className="h-7 w-7 text-slate-300" />;
}

export function WeatherPage() {
  const [data, setData] = useState<SpotForecast[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadWeather = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        WEATHER_SPOTS.map(async (spot) => {
          const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lng}` +
            `&current=temperature_2m,weather_code,wind_speed_10m` +
            `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
            `&timezone=Asia%2FDhaka&forecast_days=5`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = await res.json();
          const daily = (json.daily?.time ?? []).map((date: string, i: number) => ({
            date,
            maxC: Math.round(json.daily.temperature_2m_max?.[i] ?? 0),
            minC: Math.round(json.daily.temperature_2m_min?.[i] ?? 0),
            rainProb: Math.round(json.daily.precipitation_probability_max?.[i] ?? 0)
          }));
          return {
            spot,
            tempC: Math.round(json.current?.temperature_2m ?? 0),
            windKmh: Math.round(json.current?.wind_speed_10m ?? 0),
            rainChance: daily[0]?.rainProb ?? 0,
            weatherCode: json.current?.weather_code ?? 0,
            daily
          } satisfies SpotForecast;
        })
      );
      setData(results);
      setUpdatedAt(new Date().toISOString());
    } catch {
      setError('আবহাওয়ার লাইভ তথ্য এই মুহূর্তে আনা যায়নি। ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather();
  }, [loadWeather]);

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#18211E] flex items-center gap-2">
            <CloudSun className="h-5 w-5 text-cyan-300" />
            ভ্রমণের গন্তব্যগুলোর আবহাওয়া
          </h2>
          <p className="text-xs text-slate-400">
            Open-Meteo ফ্রি লাইভ API · সর্বশেষ আপডেট: {formatClockTime(updatedAt)}
          </p>
        </div>

        <button
          onClick={loadWeather}
          disabled={loading}
          className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          রিফ্রেশ
        </button>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="glass-card rounded-3xl p-6 h-44 animate-pulse" />
          ))}
        </div>
      ) : error || !data ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-2 border border-amber-400/25">
          <WifiOff className="h-8 w-8 text-amber-300 mx-auto" />
          <p className="font-display text-base font-bold text-[#18211E]">আবহাওয়ার তথ্য পাওয়া যায়নি</p>
          <p className="text-xs text-slate-300">{error}</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {data.map((item) => {
            const info = weatherLabel(item.weatherCode);
            return (
              <div key={item.spot.id} className="glass-card rounded-3xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#18211E]">{item.spot.name}</h3>
                    <p className="text-xs text-cyan-200">{info.label}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <WeatherIcon type={info.icon} />
                    <span className="tabular-nums-bdt text-3xl font-extrabold text-[#18211E]">
                      {item.tempC}°C
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge tone="blue">
                    <CloudRain className="h-3 w-3" /> বৃষ্টির সম্ভাবনা {item.rainChance}%
                  </Badge>
                  <Badge tone="cyan">
                    <Wind className="h-3 w-3" /> বাতাস {item.windKmh} কি.মি./ঘণ্টা
                  </Badge>
                </div>

                <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-white/10 text-center">
                  {item.daily.map((day) => (
                    <div key={day.date} className="rounded-xl bg-white/[0.03] p-2">
                      <p className="text-[10px] text-slate-400 font-mono">{day.date.slice(5)}</p>
                      <p className="text-xs font-bold text-[#18211E] mt-0.5">{day.maxC}°</p>
                      <p className="text-[10px] text-slate-400">{day.minC}°</p>
                      <p className="text-[10px] text-sky-300 mt-0.5">{day.rainProb}%</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
