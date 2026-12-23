// Mermaid 10 的 flowchart tooltip 调用 d3 selection.transition()，
// 而 d3 包声明 sideEffects: false，webpack 摇树会丢掉 d3-transition 的原型补丁。
// 全局显式加载一次，避免悬停节点时报错 tooltipElem.transition is not a function。
import 'd3-transition';
