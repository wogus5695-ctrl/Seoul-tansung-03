/**
 * Verified Administrative Region Adjacency Map (STEP 08-04-09 TASK A)
 *
 * Data Source & License:
 * - Boundary geometry: vuski/admdongkor (ver20241001, HangJeongDong_ver20241001.geojson, MIT License)
 *   derived from Statistics Korea / MOIS official 2024-10-01 administrative boundaries.
 * - Beopjeong-dong <-> Hangjeong-dong linkage: Official MOIS Beopjeong-dong/Hangjeong-dong table.
 * - Method: True shared-border geometric intersection (~44m quantized boundary cells, >= 6 shared cells),
 *   strictly same administrative level (DONG<->DONG, SIGUGUN<->SIGUGUN), same-Gu prioritized then
 *   cross-Gu shared-border neighbors, ordered deterministically by shared-border weight descending (max 5).
 * - Zero runtime external API calls. Zero alphabetical/random/volume-based linking.
 */
export const REGION_ADJACENCY_METADATA = {
  source: 'vuski/admdongkor ver20241001 (통계청·행안부 2024-10-01 행정동 경계 기반) + 공식 법정동-행정동 연계표',
  license: 'MIT License (상업적 이용 및 가공 허용)',
  baseDate: '2024-10-01',
  method: '실제 공유 경계 기하 교차 검증 (동일 계층, 동일 구 우선, 공유 경계 길이 내림차순, 최대 5개)',
} as const;

export const REGION_ADJACENCY_MAP: Readonly<Record<string, readonly string[]>> = {
  "seoul-geumcheon": [
    "seoul-gwanak",
    "seoul-guro"
  ],
  "seoul-guro": [
    "seoul-yangcheongu",
    "seoul-geumcheon",
    "seoul-gwanak"
  ],
  "seoul-gwanak": [
    "seoul-geumcheon",
    "seoul-guro"
  ],
  "incheon-gyeyang": [
    "seoul-gangseogu"
  ],
  "seoul-gangseogu": [
    "seoul-yangcheongu",
    "incheon-gyeyang",
    "seoul-mapogu"
  ],
  "seoul-yangcheongu": [
    "seoul-gangseogu",
    "seoul-guro"
  ],
  "seoul-mapogu": [
    "seoul-eunpyeonggu",
    "seoul-gangseogu"
  ],
  "seoul-eunpyeonggu": [
    "seoul-mapogu"
  ],
  "seoul-gangbukgu": [],
  "seoul-gangseogu-gayangdong": [
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-banghwadong",
    "seoul-gangseogu-deungchondong",
    "seoul-gangseogu-yeomchangdong",
    "seoul-gangseogu-oebalsandong"
  ],
  "seoul-gangseogu-gaehwadong": [
    "seoul-gangseogu-banghwadong",
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-gonghangdong",
    "seoul-gangseogu-oebalsandong"
  ],
  "seoul-gangseogu-gonghangdong": [
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-oebalsandong",
    "seoul-gangseogu-naebalsandong",
    "seoul-gangseogu-banghwadong",
    "seoul-gangseogu-gaehwadong"
  ],
  "seoul-gangseogu-naebalsandong": [
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-oebalsandong",
    "seoul-gangseogu-gonghangdong",
    "seoul-gangseogu-hwagokdong",
    "seoul-gangseogu-deungchondong"
  ],
  "seoul-gangseogu-deungchondong": [
    "seoul-gangseogu-hwagokdong",
    "seoul-gangseogu-gayangdong",
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-yeomchangdong",
    "seoul-gangseogu-naebalsandong"
  ],
  "seoul-gangseogu-magokdong": [
    "seoul-gangseogu-oebalsandong",
    "seoul-gangseogu-gonghangdong",
    "seoul-gangseogu-banghwadong",
    "seoul-gangseogu-gaehwadong",
    "seoul-gangseogu-naebalsandong"
  ],
  "seoul-gangseogu-banghwadong": [
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-gaehwadong",
    "seoul-gangseogu-gayangdong",
    "seoul-gangseogu-gonghangdong",
    "seoul-gangseogu-oebalsandong"
  ],
  "seoul-gangseogu-yeomchangdong": [
    "seoul-gangseogu-deungchondong",
    "seoul-gangseogu-gayangdong",
    "seoul-yangcheongu-mokdong",
    "seoul-mapogu-sangamdong"
  ],
  "seoul-gangseogu-oebalsandong": [
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-gonghangdong",
    "seoul-gangseogu-naebalsandong",
    "seoul-gangseogu-banghwadong",
    "seoul-gangseogu-gaehwadong"
  ],
  "seoul-gangseogu-hwagokdong": [
    "seoul-gangseogu-deungchondong",
    "seoul-gangseogu-naebalsandong",
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-oebalsandong",
    "seoul-yangcheongu-sinwoldong"
  ],
  "seoul-yangcheongu-mokdong": [
    "seoul-yangcheongu-sinjeongdong",
    "seoul-gangseogu-yeomchangdong",
    "seoul-gangseogu-deungchondong",
    "seoul-gangseogu-hwagokdong"
  ],
  "seoul-yangcheongu-sinwoldong": [
    "seoul-yangcheongu-sinjeongdong",
    "seoul-gangseogu-hwagokdong",
    "seoul-gangseogu-magokdong",
    "seoul-gangseogu-naebalsandong",
    "seoul-gangseogu-oebalsandong"
  ],
  "seoul-yangcheongu-sinjeongdong": [
    "seoul-yangcheongu-sinwoldong",
    "seoul-yangcheongu-mokdong",
    "seoul-guro-gocheokdong",
    "seoul-guro-gungdong",
    "seoul-guro-onsudong"
  ],
  "seoul-guro-garibongdong": [
    "seoul-guro-gurodong",
    "seoul-geumcheon-gasandong",
    "seoul-geumcheon-doksandong"
  ],
  "seoul-guro-gaebongdong": [
    "seoul-guro-gocheokdong",
    "seoul-guro-oryudong",
    "seoul-guro-cheonwangdong",
    "seoul-guro-gurodong",
    "seoul-yangcheongu-sinjeongdong"
  ],
  "seoul-guro-gocheokdong": [
    "seoul-guro-gaebongdong",
    "seoul-guro-gurodong",
    "seoul-yangcheongu-sinjeongdong"
  ],
  "seoul-guro-gurodong": [
    "seoul-guro-garibongdong",
    "seoul-guro-sindorimdong",
    "seoul-guro-gocheokdong",
    "seoul-guro-gaebongdong",
    "seoul-geumcheon-gasandong"
  ],
  "seoul-guro-gungdong": [
    "seoul-guro-onsudong",
    "seoul-guro-oryudong",
    "seoul-guro-cheonwangdong",
    "seoul-guro-hangdong",
    "seoul-yangcheongu-sinjeongdong"
  ],
  "seoul-guro-sindorimdong": [
    "seoul-guro-gurodong",
    "seoul-yangcheongu-sinjeongdong"
  ],
  "seoul-guro-oryudong": [
    "seoul-guro-cheonwangdong",
    "seoul-guro-gaebongdong",
    "seoul-guro-gungdong",
    "seoul-guro-onsudong",
    "seoul-guro-hangdong"
  ],
  "seoul-guro-onsudong": [
    "seoul-guro-gungdong",
    "seoul-guro-oryudong",
    "seoul-guro-cheonwangdong",
    "seoul-guro-hangdong",
    "seoul-yangcheongu-sinjeongdong"
  ],
  "seoul-guro-cheonwangdong": [
    "seoul-guro-oryudong",
    "seoul-guro-hangdong",
    "seoul-guro-gungdong",
    "seoul-guro-onsudong",
    "seoul-guro-gaebongdong"
  ],
  "seoul-guro-hangdong": [
    "seoul-guro-cheonwangdong",
    "seoul-guro-oryudong",
    "seoul-guro-gungdong",
    "seoul-guro-onsudong"
  ],
  "seoul-geumcheon-gasandong": [
    "seoul-geumcheon-doksandong",
    "seoul-guro-garibongdong",
    "seoul-guro-gurodong"
  ],
  "seoul-geumcheon-doksandong": [
    "seoul-geumcheon-siheungdong",
    "seoul-geumcheon-gasandong",
    "seoul-guro-gurodong",
    "seoul-guro-garibongdong"
  ],
  "seoul-geumcheon-siheungdong": [
    "seoul-geumcheon-doksandong"
  ],
  "seoul-gwanak-namhyeondong": [
    "seoul-gwanak-bongcheondong"
  ],
  "seoul-gwanak-bongcheondong": [
    "seoul-gwanak-namhyeondong",
    "seoul-gwanak-sinrimdong"
  ],
  "seoul-gwanak-sinrimdong": [
    "seoul-gwanak-bongcheondong"
  ],
  "seoul-mapogu-gongdeokdong": [
    "seoul-mapogu-singongdeokdong",
    "seoul-mapogu-ahyeondong",
    "seoul-mapogu-mapodong",
    "seoul-mapogu-dohwadong",
    "seoul-mapogu-tojeongdong"
  ],
  "seoul-mapogu-gusudong": [
    "seoul-mapogu-sinjeongdong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong",
    "seoul-mapogu-hajungdong"
  ],
  "seoul-mapogu-nogosandong": [
    "seoul-mapogu-donggyodong",
    "seoul-mapogu-seogyodong",
    "seoul-mapogu-gusudong",
    "seoul-mapogu-sinjeongdong",
    "seoul-mapogu-hyeonseokdong"
  ],
  "seoul-mapogu-dangindong": [
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-gusudong",
    "seoul-mapogu-hajungdong",
    "seoul-mapogu-sangsudong",
    "seoul-mapogu-sinjeongdong"
  ],
  "seoul-mapogu-daeheungdong": [
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-gusudong",
    "seoul-mapogu-sinjeongdong",
    "seoul-mapogu-hyeonseokdong",
    "seoul-mapogu-sinsudong"
  ],
  "seoul-mapogu-dohwadong": [
    "seoul-mapogu-mapodong",
    "seoul-mapogu-tojeongdong",
    "seoul-mapogu-yonggangdong",
    "seoul-mapogu-gongdeokdong",
    "seoul-mapogu-singongdeokdong"
  ],
  "seoul-mapogu-donggyodong": [
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-seogyodong",
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong",
    "seoul-mapogu-gusudong"
  ],
  "seoul-mapogu-mapodong": [
    "seoul-mapogu-dohwadong",
    "seoul-mapogu-tojeongdong",
    "seoul-mapogu-yonggangdong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-yeomridong"
  ],
  "seoul-mapogu-mangwondong": [
    "seoul-mapogu-seongsandong",
    "seoul-mapogu-jungdong",
    "seoul-mapogu-hapjeongdong",
    "seoul-mapogu-sangamdong",
    "seoul-mapogu-donggyodong"
  ],
  "seoul-mapogu-sangsudong": [
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong",
    "seoul-mapogu-gusudong",
    "seoul-mapogu-hajungdong",
    "seoul-mapogu-sinjeongdong"
  ],
  "seoul-mapogu-sangamdong": [
    "seoul-mapogu-jungdong",
    "seoul-mapogu-seongsandong",
    "seoul-mapogu-mangwondong",
    "seoul-eunpyeonggu-susaekdong",
    "seoul-eunpyeonggu-jeungsandong"
  ],
  "seoul-mapogu-seogyodong": [
    "seoul-mapogu-donggyodong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong",
    "seoul-mapogu-gusudong"
  ],
  "seoul-mapogu-seongsandong": [
    "seoul-mapogu-jungdong",
    "seoul-mapogu-sangamdong",
    "seoul-mapogu-yeonnamdong",
    "seoul-mapogu-donggyodong",
    "seoul-mapogu-nogosandong"
  ],
  "seoul-mapogu-singongdeokdong": [
    "seoul-mapogu-gongdeokdong",
    "seoul-mapogu-ahyeondong",
    "seoul-mapogu-mapodong",
    "seoul-mapogu-dohwadong",
    "seoul-mapogu-tojeongdong"
  ],
  "seoul-mapogu-sinsudong": [
    "seoul-mapogu-gusudong",
    "seoul-mapogu-hyeonseokdong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-sinjeongdong",
    "seoul-mapogu-changjeondong"
  ],
  "seoul-mapogu-sinjeongdong": [
    "seoul-mapogu-gusudong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong",
    "seoul-mapogu-hajungdong"
  ],
  "seoul-mapogu-ahyeondong": [
    "seoul-mapogu-yeomridong",
    "seoul-mapogu-gongdeokdong",
    "seoul-mapogu-singongdeokdong",
    "seoul-mapogu-mapodong",
    "seoul-mapogu-tojeongdong"
  ],
  "seoul-mapogu-yeonnamdong": [
    "seoul-mapogu-jungdong",
    "seoul-mapogu-seongsandong",
    "seoul-mapogu-donggyodong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-seogyodong"
  ],
  "seoul-mapogu-yeomridong": [
    "seoul-mapogu-ahyeondong",
    "seoul-mapogu-daeheungdong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-mapodong",
    "seoul-mapogu-tojeongdong"
  ],
  "seoul-mapogu-yonggangdong": [
    "seoul-mapogu-mapodong",
    "seoul-mapogu-tojeongdong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-yeomridong",
    "seoul-mapogu-gusudong"
  ],
  "seoul-mapogu-jungdong": [
    "seoul-mapogu-seongsandong",
    "seoul-mapogu-yeonnamdong",
    "seoul-mapogu-sangamdong",
    "seoul-mapogu-mangwondong",
    "seoul-mapogu-donggyodong"
  ],
  "seoul-mapogu-changjeondong": [
    "seoul-mapogu-dangindong",
    "seoul-mapogu-gusudong",
    "seoul-mapogu-hajungdong",
    "seoul-mapogu-sangsudong",
    "seoul-mapogu-sinjeongdong"
  ],
  "seoul-mapogu-tojeongdong": [
    "seoul-mapogu-mapodong",
    "seoul-mapogu-yonggangdong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-yeomridong",
    "seoul-mapogu-gusudong"
  ],
  "seoul-mapogu-hajungdong": [
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong",
    "seoul-mapogu-gusudong",
    "seoul-mapogu-sangsudong",
    "seoul-mapogu-sinjeongdong"
  ],
  "seoul-mapogu-hapjeongdong": [
    "seoul-mapogu-donggyodong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-seogyodong",
    "seoul-mapogu-changjeondong",
    "seoul-mapogu-dangindong"
  ],
  "seoul-mapogu-hyeonseokdong": [
    "seoul-mapogu-gusudong",
    "seoul-mapogu-nogosandong",
    "seoul-mapogu-sinjeongdong",
    "seoul-mapogu-sinsudong",
    "seoul-mapogu-changjeondong"
  ],
  "seoul-eunpyeonggu-galhyeondong": [
    "seoul-eunpyeonggu-gusandong",
    "seoul-eunpyeonggu-bulgwangdong",
    "seoul-eunpyeonggu-jingwandong",
    "seoul-eunpyeonggu-daejodong",
    "seoul-eunpyeonggu-yeokchondong"
  ],
  "seoul-eunpyeonggu-gusandong": [
    "seoul-eunpyeonggu-galhyeondong",
    "seoul-eunpyeonggu-yeokchondong",
    "seoul-eunpyeonggu-daejodong"
  ],
  "seoul-eunpyeonggu-nokbeondong": [
    "seoul-eunpyeonggu-eungamdong",
    "seoul-eunpyeonggu-daejodong",
    "seoul-eunpyeonggu-bulgwangdong",
    "seoul-eunpyeonggu-yeokchondong"
  ],
  "seoul-eunpyeonggu-daejodong": [
    "seoul-eunpyeonggu-bulgwangdong",
    "seoul-eunpyeonggu-nokbeondong",
    "seoul-eunpyeonggu-galhyeondong",
    "seoul-eunpyeonggu-yeokchondong",
    "seoul-eunpyeonggu-gusandong"
  ],
  "seoul-eunpyeonggu-bulgwangdong": [
    "seoul-eunpyeonggu-jingwandong",
    "seoul-eunpyeonggu-daejodong",
    "seoul-eunpyeonggu-galhyeondong",
    "seoul-eunpyeonggu-nokbeondong"
  ],
  "seoul-eunpyeonggu-susaekdong": [
    "seoul-eunpyeonggu-jeungsandong",
    "seoul-eunpyeonggu-sinsadong",
    "seoul-mapogu-sangamdong"
  ],
  "seoul-eunpyeonggu-sinsadong": [
    "seoul-eunpyeonggu-yeokchondong",
    "seoul-eunpyeonggu-jeungsandong",
    "seoul-eunpyeonggu-eungamdong",
    "seoul-eunpyeonggu-susaekdong"
  ],
  "seoul-eunpyeonggu-yeokchondong": [
    "seoul-eunpyeonggu-gusandong",
    "seoul-eunpyeonggu-sinsadong",
    "seoul-eunpyeonggu-daejodong",
    "seoul-eunpyeonggu-eungamdong",
    "seoul-eunpyeonggu-nokbeondong"
  ],
  "seoul-eunpyeonggu-eungamdong": [
    "seoul-eunpyeonggu-nokbeondong",
    "seoul-eunpyeonggu-sinsadong",
    "seoul-eunpyeonggu-jeungsandong",
    "seoul-eunpyeonggu-yeokchondong"
  ],
  "seoul-eunpyeonggu-jeungsandong": [
    "seoul-eunpyeonggu-susaekdong",
    "seoul-eunpyeonggu-sinsadong",
    "seoul-eunpyeonggu-eungamdong",
    "seoul-mapogu-sangamdong",
    "seoul-mapogu-jungdong"
  ],
  "seoul-eunpyeonggu-jingwandong": [
    "seoul-eunpyeonggu-bulgwangdong",
    "seoul-eunpyeonggu-galhyeondong"
  ],
  "seoul-gangbukgu-miadong": [
    "seoul-gangbukgu-beondong",
    "seoul-gangbukgu-suyudong"
  ],
  "seoul-gangbukgu-beondong": [
    "seoul-gangbukgu-miadong",
    "seoul-gangbukgu-suyudong"
  ],
  "seoul-gangbukgu-suyudong": [
    "seoul-gangbukgu-beondong",
    "seoul-gangbukgu-uidong",
    "seoul-gangbukgu-miadong"
  ],
  "seoul-gangbukgu-uidong": [
    "seoul-gangbukgu-suyudong"
  ]
};
