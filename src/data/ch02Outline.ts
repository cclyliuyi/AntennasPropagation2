import { openingTitles } from './openingTitles.ts';

export const radiationSections = [
  ['2.0', '一段电流，三米之外', 'potential', 3, '只知道源，能预测探针的读数吗？'],
  ['2.1', '从麦克斯韦方程到矢量磁位', 'potential', 15, '直接求磁场遇到什么困难？为什么可以选择规范？'],
  ['2.2', '电流的信息怎样传到空间各处', 'potential', 12, '怎样从波动方程推到每一段电流的贡献？'],
  ['2.3', openingTitles['2.2'], 'potential', 14, '对势求两次旋度，为什么出现三种距离幂次？'],
  ['2.4', '辐射场中的能量', 'power', 9, '探针附近的强场，有多少在向远处输送能量？'],
  ['2.5', '从电流元到小电流环', 'power', 8, '把直导线弯成小环，电场和磁场怎样变？'],
  ['2.6', '从精确解到工程近似', 'zones', 14, '只留下辐射项，读数会差多少？暗室够长吗？'],
  ['2.7', '回到三米之外', 'power', 5, '只测正侧面一点，能推算出总辐射功率吗？'],
] as const;

// Notebook keys identify experiments. Two different aperture experiments now share §2.6.
export const radiationActivitySections: Record<string, string> = {
  '2.1': '2.2', '2.2': '2.3', '2.3': '2.6', '2.4': '2.5', '2.5': '2.4', '2.6': '2.6',
};
