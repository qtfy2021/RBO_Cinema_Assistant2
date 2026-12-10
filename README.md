# RBO Cinema Guide

圣诞活动的英文影院客服原型。使用 Flask 框架、GLM 工具调用和原有的虚构影院数据。普通推荐优先考虑《胡桃夹子》。点名咨询、明确要求其他类型或比较剧目时，才使用其他八部作品的资料。剧目资料和影院排片分别维护。

## 启动

安装 Python 3.10 或更高版本，在包含 app.py 的目录运行：

```sh
python -m pip install -r requirements.txt
python app.py
```

设置环境变量 `ZHIPU_API_KEY` 可启用英文自由对话。无密钥时仍可使用 Explore a production 与 Find a screening。Windows 若缺少时区数据库，请安装 requirements.txt 中的 tzdata。

## 课堂演示

- 推荐理由：问 "I've never seen a ballet. My sister and I love Christmas music. What would you recommend?"
- 真实订票跳转：在 Find a screening 里选 Cinema listings、The Nutcracker、Colchester、2 人，起止日期都选 2026-12-20，选择 Afternoon。结果进入 Firstsite 对应该场的订票页。日期已过时，系统会过滤旧场次。
- 追问其他剧目：问 "How is Manon different from The Nutcracker?"，再问 "How long is Manon?"。询问本地场次时才转入排片查询。
- 原活动页演示：选择 Campaign demo、Oxford、3 人，查询 2026-12-13 至 2026-12-20。场次、影院名和团体估价均为虚构。日后重演可在启动前设置环境变量 DEMO_TODAY=2026-12-10。固定日期只用于课堂演示。

## 数据维护

- data/films.json 共九部。featured 控制默认推荐；每项附官网资料、英国转播日期和该剧专属的官方查场链接。good_for 是根据剧情和时长作出的编辑判断。
- data/venue_listings.json 是 2026-12-10 核对的六场影院公开排片。Firstsite 有逐场入口，Castle Sidcup 指向该影院的剧目排期页。新排期需重新核对日期、时间和链接。系统没有实时余票、相邻座位或全国影院库存。
- data/screenings.json 保留原活动页虚构场次，用于距离排序及成人、儿童团体估价。不可用来预订。
- 地点解析沿用原型的城市与邮区映射，按城市近似。伦敦的实际收录场次只覆盖 Sidcup。其他地点会显示该剧官方查场入口。

## 验证

```sh
python -m pip install pytest
python -m pytest tests
```
