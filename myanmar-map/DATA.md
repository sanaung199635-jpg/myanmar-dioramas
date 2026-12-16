# 数据来源与许可 · Data sources and licences

`data/` 里的文件由 `tools/build_data.py` 从下列公开数据生成。坐标系为 WGS84（EPSG:4326）。

| 内容 | 来源 | 许可 |
| --- | --- | --- |
| 国界、海岸线、省邦（14 个一级行政区）、河流中心线、湖泊、道路、铁路、城镇、小岛 | [Natural Earth](https://www.naturalearthdata.com/) 1:10m：admin_0_countries、admin_1_states_provinces、rivers_lake_centerlines、lakes、roads、railroads、populated_places_simple、minor_islands（GeoJSON 版本取自 github.com/nvkelso/natural-earth-vector） | 公有领域（Public Domain） |
| 内比都联邦区边界（relation 5996482）、心形湖 Rih Lake（way 203588114）、茵莱湖（relation 5661748）、因多吉湖（relation 7181898）、迈立开江与恩梅开江 | [OpenStreetMap](https://www.openstreetmap.org/copyright)，经 Overpass API 下载 | © OpenStreetMap contributors，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/) |
| 地形高程（zoom 7 的 40 块 Terrarium 瓦片） | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（Mapzen / Tilezen joerd） | 见 [tilezen/joerd 署名说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)：含 SRTM、GMTED2010、ETOPO1 等，USGS / NASA / NOAA 数据为公有领域 |
| 地表颜色 `albedo.jpg` | 由上面的高程、海岸线和省邦按土地覆盖规则程序生成（稻田三角洲、中部干燥区、掸邦高原、松林、岩石、雪线、沙滩、红树林、海床） | 本仓库原创 |
| 城市体素微缩 `minis.webp`、`minis.json` | 由本仓库九座城市沙盘的俯视画面、高度图与侧面土层生成（`tools/capture_minis.mjs`、`tools/build_minis.py`） | 本仓库原创 |
| 城市介绍、地标、旅程文字 `cities.json`、`src/tour.js` | 本仓库撰写 | 本仓库原创 |

处理说明：

- Natural Earth 与 geoBoundaries 的缅甸一级行政区都只有 14 个（内比都并在曼德勒省里）。这里用 OSM 的内比都联邦区多边形从其他区中扣除，得到 15 个单元。geoBoundaries 只做了比对，没有使用。
- Natural Earth 没有迈立开江，所以迈立开江、恩梅开江取自 OSM；两江交汇点密松计算为 97.5041°E, 25.7087°N。
- 地块之外的海域范围（围绕海岸约 1–2° 的“海裙”）是为了做成漂浮的微缩块而画的，不是领海界线。
- 边界只用于地图展示，不代表对任何领土争议的立场。

重新生成数据：

```bash
pip install shapely scipy numpy pillow
python tools/build_data.py <原始数据文件夹>
```

原始数据文件夹需要包含上表中的 Natural Earth GeoJSON、`osm.json`、`osm_rivers.json`（Overpass 导出）以及 `dem/7_{x}_{y}.png`（x = 96–100，y = 53–60）。
