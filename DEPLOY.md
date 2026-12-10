# Flask 部署说明

## 本地运行

```sh
python -m pip install -r requirements.txt
python app.py
```

默认端口 5000，通过环境变量 `PORT` 可修改。

## 配置 API Key

设置环境变量：

```sh
set ZHIPU_API_KEY=你的智谱API密钥
```

无密钥时仍可使用 Explore a production 和 Find a screening 功能，但无法使用自由对话。

## 生产部署

推荐使用 gunicorn（Linux）或 waitress（Windows）：

```sh
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

Windows 下：

```sh
pip install waitress
waitress-serve --port=5000 app:app
```