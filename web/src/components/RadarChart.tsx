import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import type { EChartsType } from 'echarts/core';
import { RadarChart as EChartsRadar } from 'echarts/charts';
import { CanvasRenderer } from 'echarts/renderers';
import type { RadarData } from '../api/types';
import { useThemeStore } from '../store/themeStore';

echarts.use([EChartsRadar, CanvasRenderer]);

interface RadarChartProps {
  data: RadarData;
}

/** 8 维雷达图(ECharts):像素风配色、随主题切换重绘、关闭平滑动画 */
export function RadarChart({ data }: RadarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsType | null>(null);
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    chartRef.current = chart;
    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const isNight = theme === 'night';
    const textColor = isNight ? '#f0e6d2' : '#2b2b2b';
    const gridLine = isNight ? '#4c5070' : '#c9b48a';
    const accent = isNight ? '#ffd166' : '#e05a5a';
    const fill = isNight ? 'rgba(255, 209, 102, 0.32)' : 'rgba(224, 90, 90, 0.3)';

    chart.setOption(
      {
        animation: false,
        radar: {
          indicator: data.dimensions.map((d) => ({ name: d.label, max: 100 })),
          radius: '64%',
          center: ['50%', '52%'],
          splitNumber: 4,
          axisName: { color: textColor, fontSize: 12, fontFamily: 'SimSun, monospace' },
          axisLine: { lineStyle: { color: gridLine, width: 1 } },
          splitLine: { lineStyle: { color: gridLine, width: 1, type: 'solid' } },
          splitArea: { show: false },
        },
        series: [
          {
            type: 'radar',
            symbol: 'rect',
            symbolSize: 5,
            data: [
              {
                value: data.dimensions.map((d) => d.score),
                name: '学习力',
                areaStyle: { color: fill },
                lineStyle: { color: accent, width: 2 },
                itemStyle: { color: accent, borderColor: isNight ? '#1a1c2c' : '#2b2b2b', borderWidth: 1 },
              },
            ],
          },
        ],
      },
      true,
    );
  }, [data, theme]);

  return <div ref={containerRef} className="radar-chart" role="img" aria-label="8 维学习雷达图" />;
}
