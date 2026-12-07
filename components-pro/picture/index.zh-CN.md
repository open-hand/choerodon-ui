---
category: Pro Components
subtitle: 图片
type: Data Display
title: Picture
---

图片

## 何时使用



## API

### Picture
 
属性说明如下：

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| width | 宽度 | number |  |
| height | 高度 | number |  |
| src | 路径 | string |  |
| border | 边框 | boolean |  |
| block | 块级图片 | boolean | true |
| lazy | 懒加载 | boolean |  |
| modalProps | 图片预览弹窗属性，详情见 [ModalProps](/components/modal/#Modal) | ModalProps |  |
| preview | 可预览 | boolean | true |
| previewUrl | 预览时的路径， 默认为src | string |  |
| downloadUrl | 预览时的下载路径 | string \| Function |  |
| previewTarget | 预览方式，若设置则通过a标签来预览， 默认是弹窗预览 | string |  |
| index | 序号, 配合[Picture.Provider](#Picture.Provider)进行组预览 | number |  |
| status | 状态 | 'empty' \| 'loaded' \| 'error' \| 'loading' |  |
| objectFit | 填充方式, [ObjectFit](#ObjectFit) | ObjectFit | 'fill' |
| objectPosition | 指定图片在容器中的位置。 | 'top' \| 'right' \| 'bottom' \| 'left' \| 'center' \| string | 'center' |
| sources | 根据媒体查询显示不同的图片，IE 不支持，[Source](#Source) | Source[] |   |
| children | 代替图片渲染 | ReactNode |   |
| onBeforeClick | 点击事件前(图片预览前)执行, 返回值为 false 时, 不执行默认预览 | () => (Promise<boolean \| void> \| boolean \| void) |  |
| wheelMode | 弹窗预览的滚轮行为。`auto` 下单图缩放，多图默认切图，点击缩放按钮后滚轮缩放，切图后恢复滚轮切图。`zoom` 只缩放；`switch` 只切图，单图时无操作。按钮仍可正常使用。 | 'auto' \| 'zoom' \| 'switch' | 继承 Provider，否则为 'auto' |

### Picture.Provider
 
图片组预览提供者

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| modalProps | 图片预览弹窗属性，详情见 [ModalProps](/components/modal/#Modal) | ModalProps |  |
| wheelMode | 分组预览的滚轮行为；打开预览的 Picture 可覆盖此值，点击和通过 ref 调用 `preview()` 均生效。 | 'auto' \| 'zoom' \| 'switch' | 'auto' |

例如，`<Picture.Provider wheelMode="zoom">` 让组内预览默认只用滚轮缩放。

### Picture.Context
 
图片组预览上下文

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| preview(index, modalProps?, wheelMode?) | 从指定索引打开预览；可覆盖 Provider 的弹窗属性和滚轮模式。 | Function |  |

### ObjectFit

| 属性 | 说明  | 
| --- | --- | 
| fill | 不保证保持原有的比例，内容拉伸填充整个内容容器。 | 
| contain | 保持原有尺寸比例。内容被缩放。 | 
| cover | 保持原有尺寸比例。但部分内容可能被剪切。 | 
| none | 保留原有元素内容的长度和宽度，也就是说内容不会被重置。 | 
| scale-down | 保持原有尺寸比例。内容的尺寸与 none 或 contain 中的一个相同，取决于它们两个之间谁得到的对象尺寸会更小一些。 | 

### Source

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| media | 媒体查询， 如`(min-width: 800)` | string |  |
| srcset | 图片路径， 当媒体查询匹配时显示 | string |  |

<style>
[id^="components-picture-demo-"] .c7n-col-24,
[id^="components-picture-demo-"] .c7n-col-12 {
  margin-bottom: 12px;
}
</style>
