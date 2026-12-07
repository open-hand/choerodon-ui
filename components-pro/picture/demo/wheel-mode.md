---
order: 4
title:
  zh-CN: 切换滚轮模式
  en-US: Switch wheel mode
---

## zh-CN

先选择 `wheelMode`，再点击任一图片打开预览。`auto` 默认滚动切图，点击缩放按钮后滚动缩放，点击上一张或下一张后恢复滚动切图。选择 `zoom` 或 `switch` 时，滚轮始终只缩放或只切图。关闭预览后可选择另一种模式进行对比。

## en-US

Select a `wheelMode`, then click either image to open the preview. In `auto`, the wheel switches images until you click a zoom button. Clicking Previous or Next restores switching. In `zoom` or `switch`, the wheel only zooms or only switches images, respectively. Close the preview to try another mode.

````jsx
import { Picture } from 'choerodon-ui/pro';

const images = [
  'https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png',
  'https://file.open.hand-china.com/hsop-image-host/team/3/f0350dbd1f804bd2bf9458d9f3d10f71@y1.png',
];

function App() {
  const [wheelMode, setWheelMode] = React.useState('auto');

  return (
    <>
      <p>
        <label>
          wheelMode: <select value={wheelMode} onChange={e => setWheelMode(e.target.value)}>
            <option value="auto">auto</option>
            <option value="zoom">zoom</option>
            <option value="switch">switch</option>
          </select>
        </label>
      </p>
      <Picture.Provider wheelMode={wheelMode}>
        {images.map((src, index) => (
          <Picture key={src} src={src} index={index} width={100} height={100} objectFit="contain" block={false} />
        ))}
      </Picture.Provider>
    </>
  );
}

ReactDOM.render(<App />, mountNode);
````
