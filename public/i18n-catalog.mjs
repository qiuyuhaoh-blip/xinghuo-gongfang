// Static display copy only. Never translate job inputs, user material, or tool IDs.
// Keep the original catalog/routes as the source when changing the UI language.
const languages = ['zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'pt-BR']

// Each row starts with the backend ID and a task profile. The optional final
// segment lists fixed product names, metrics, or file formats relevant to the task.
// All eight translations are keyed by ID so sorting and filtering are independent.
const titles = new Map()
function add(rows) {
  for (const row of rows.trim().split('\n')) {
    const [key, ...labels] = row.split('|')
    const [id, profile] = key.split(' ')
    const terms = labels.length === languages.length + 1 ? labels.pop() : ''
    if (labels.length !== languages.length || titles.has(id)) throw Error('Invalid card translations for ' + id)
    titles.set(id, {profile, labels, terms})
  }
}

add(`
seo triage|SEO 任務分流|Choose an SEO task|SEO タスクの選択|SEO 작업 선택|Elegir una tarea SEO|Choisir une tâche SEO|SEO-Aufgabe wählen|Escolher uma tarefa de SEO
seo-audit audit|全站 SEO 稽核|Sitewide SEO audit|サイト全体の SEO 監査|사이트 전체 SEO 감사|Auditoría SEO del sitio|Audit SEO du site|SEO-Audit der Website|Auditoria de SEO do site
seo-page page|單頁診斷|Single-page audit|ページ単位の診断|단일 페이지 진단|Diagnóstico de página|Diagnostic d’une page|Einzelseite prüfen|Diagnóstico de página|HTML · H1 · canonical
seo-technical technical|技術 SEO|Technical SEO|テクニカル SEO|기술 SEO|SEO técnico|SEO technique|Technisches SEO|SEO técnico|HTTP · robots.txt · noindex · canonical
seo-ecommerce product|電商搜尋診斷|Ecommerce SEO|EC サイトの検索診断|쇼핑몰 검색 진단|SEO para tiendas|SEO e-commerce|Shop-SEO|SEO para lojas|Product · Offer
seo-geo citation|AI 搜尋與引用|AI search and citations|AI 検索と引用|AI 검색 및 인용|Búsqueda y citas de IA|Recherche et citations IA|KI-Suche und Quellen|Busca e citações de IA|AI Overviews · ChatGPT
seo-content facts|內容可信度審查|Content credibility|コンテンツの信頼性|콘텐츠 신뢰성 검토|Credibilidad del contenido|Fiabilité du contenu|Inhalte auf Belege prüfen|Credibilidade do conteúdo
seo-content-brief brief|頁面內容簡報|Page content brief|ページ制作指示書|페이지 기획서|Plan de contenido de página|Cahier des charges de page|Seitenbriefing|Briefing de página
seo-sxo intent|搜尋意圖比對|Search intent match|検索意図との一致|검색 의도 일치도|Intención de búsqueda|Intention de recherche|Suchintention prüfen|Intenção de busca
seo-cluster cluster|關鍵字分群|Keyword clusters|キーワードの分類|키워드 그룹화|Grupos de palabras clave|Groupes de mots-clés|Keyword-Gruppen|Grupos de palavras-chave|SERP
seo-plan strategy|搜尋成長計畫|Search growth plan|検索流入の改善計画|검색 성장 계획|Plan de crecimiento SEO|Plan de croissance SEO|SEO-Wachstumsplan|Plano de crescimento em SEO
seo-sitemap architecture|網站地圖|XML sitemaps|XML サイトマップ|XML 사이트맵|Mapas del sitio XML|Sitemaps XML|XML-Sitemaps|Sitemaps XML|sitemap.xml · HTTP
seo-schema markup|結構化資料|Structured data|構造化データ|구조화 데이터|Datos estructurados|Données structurées|Strukturierte Daten|Dados estruturados|Schema.org · JSON-LD
seo-images images|圖片搜尋最佳化|Image SEO|画像 SEO|이미지 SEO|SEO de imágenes|SEO des images|Bilder-SEO|SEO de imagens|alt · srcset · sizes
seo-backlinks links|反向連結與來源網域|Backlinks and referring domains|被リンクと参照ドメイン|백링크와 참조 도메인|Enlaces y dominios de referencia|Liens et domaines référents|Backlinks und verweisende Domains|Backlinks e domínios de referência
seo-google analytics|Google 搜尋資料|Google search data|Google 検索データ|Google 검색 데이터|Datos de búsqueda de Google|Données de recherche Google|Google-Suchdaten|Dados da Pesquisa Google|GSC · GA4 · PageSpeed · CrUX
seo-drift change|上線前後比對|Before and after release|公開前後の差分|배포 전후 비교|Antes y después de publicar|Avant et après publication|Vor und nach dem Rollout|Antes e depois da publicação|title · canonical · robots · JSON-LD
seo-competitor-pages comparison|競品比較頁|Competitor comparison pages|競合比較ページ|경쟁사 비교 페이지|Páginas comparativas|Pages de comparaison|Vergleichsseiten|Páginas comparativas
seo-programmatic template|大量頁面規劃|Programmatic SEO plan|ページの一括生成計画|대량 페이지 기획|Plan de SEO programático|Plan de SEO programmatique|Programmatische Seitenplanung|Plano de SEO programático
seo-hreflang locale|多語系搜尋標籤|Hreflang checks|hreflang の確認|hreflang 검사|Revisión de hreflang|Vérifier les balises hreflang|Hreflang prüfen|Verificação de hreflang|hreflang · canonical · x-default
seo-local local|在地商家搜尋|Local business search|ローカル検索|지역 업체 검색|Búsqueda de negocios locales|Recherche locale|Lokale Suche|Busca de empresas locais
seo-maps maps|地圖排名與評價|Map rankings and reviews|地図の順位と口コミ|지도 순위와 리뷰|Posición y reseñas en mapas|Classement et avis sur les cartes|Kartenranking und Rezensionen|Posições e avaliações em mapas|Google Maps · DataForSEO
seo-agentic journey|AI 代理操作體驗|AI agent navigation|AI エージェントの操作性|AI 에이전트 탐색|Navegación de agentes de IA|Navigation des agents IA|Navigation für KI-Agenten|Navegação de agentes de IA
seo-flow strategy|FLOW 搜尋回顧|FLOW search review|FLOW 検索レビュー|FLOW 검색 검토|Revisión de búsqueda FLOW|Bilan de recherche FLOW|FLOW-Suchanalyse|Revisão de busca FLOW
seo-shopify audit|Shopify 商店檢索|Shopify store crawl|Shopify ストアのクロール|Shopify 스토어 크롤링|Rastreo de tiendas Shopify|Exploration d’une boutique Shopify|Shopify-Shop crawlen|Rastreamento de loja Shopify|Shopify · sitemap.xml · Crawler Access
seo-firecrawl architecture|Firecrawl 網站地圖|Firecrawl site map|Firecrawl サイトマップ|Firecrawl 사이트맵|Mapa con Firecrawl|Plan de site Firecrawl|Firecrawl-Seitenstruktur|Mapa do site com Firecrawl|Firecrawl MCP
seo-unlighthouse speed|批次效能檢查|Performance across pages|複数ページの速度比較|페이지별 성능 비교|Rendimiento por página|Performance par page|Leistungsvergleich von Seiten|Desempenho por página|Unlighthouse · Node.js 22+
seo-image-gen visual|搜尋預覽圖設計|Search preview images|検索用プレビュー画像|검색 미리보기 이미지|Imágenes de vista previa|Visuels d’aperçu|Vorschaubilder für die Suche|Imagens de prévia|Open Graph · nanobanana MCP
seo-bing technical|Bing 索引檢查|Bing indexing checks|Bing のインデックス確認|Bing 색인 확인|Indexación en Bing|Indexation Bing|Bing-Indexierung|Indexação no Bing|Bing Webmaster Tools · IndexNow
seo-ahrefs links|Ahrefs 反向連結研究|Ahrefs backlink research|Ahrefs 被リンク調査|Ahrefs 백링크 조사|Enlaces entrantes en Ahrefs|Liens entrants dans Ahrefs|Ahrefs-Backlinkanalyse|Pesquisa de backlinks no Ahrefs|Ahrefs MCP
seo-dataforseo keywords|DataForSEO 關鍵字調查|DataForSEO research|DataForSEO 検索調査|DataForSEO 검색 조사|Investigación con DataForSEO|Étude avec DataForSEO|DataForSEO-Recherche|Pesquisa com DataForSEO|DataForSEO MCP · SERP
seo-matomo analytics|Matomo 自然流量|Matomo organic traffic|Matomo 自然検索流入|Matomo 자연 유입|Tráfico orgánico en Matomo|Trafic naturel dans Matomo|Matomo-Suchzugriffe|Tráfego orgânico no Matomo|Matomo API
seo-posthog funnel|PostHog 自然搜尋路徑|PostHog organic journeys|PostHog 自然検索の行動経路|PostHog 자연 검색 경로|Recorridos orgánicos en PostHog|Parcours organiques dans PostHog|PostHog-Nutzerpfade|Jornadas orgânicas no PostHog|PostHog MCP
seo-profound citation|Profound 引用趨勢|Profound citation trends|Profound 引用の推移|Profound 인용 추세|Tendencias de citas en Profound|Évolution des citations Profound|Zitationstrends in Profound|Tendências de citações no Profound|Profound API
seo-seranking citation|SE Ranking 能見度|SE Ranking visibility|SE Ranking での露出|SE Ranking 노출 분석|Visibilidad en SE Ranking|Visibilité dans SE Ranking|Sichtbarkeit in SE Ranking|Visibilidade no SE Ranking|SE Ranking
`)

add(`
blog triage|文章任務分流|Choose an editorial task|記事作業の選択|글 작업 선택|Elegir tarea editorial|Choisir une tâche éditoriale|Redaktionsaufgabe wählen|Escolher tarefa editorial
blog-write draft|撰寫新文章|Draft a new article|新規記事の執筆|새 글 작성|Redactar un artículo|Rédiger un article|Artikel schreiben|Escrever um artigo
blog-rewrite rewrite|舊文改寫與更新|Rewrite and update|記事のリライトと更新|기존 글 수정 및 갱신|Reescribir y actualizar|Réécrire et actualiser|Artikel überarbeiten|Reescrever e atualizar
blog-brief brief|單篇文章簡報|Article brief|記事の制作指示書|글 기획서|Encargo editorial|Brief éditorial|Artikelbriefing|Briefing de artigo
blog-outline outline|文章大綱|Article outline|記事の構成案|글 개요|Esquema del artículo|Plan de l’article|Artikelgliederung|Estrutura do artigo
blog-factcheck facts|事實與引用查核|Fact and citation checks|事実と引用の確認|사실 및 인용 검증|Verificar hechos y citas|Vérifier les faits et citations|Fakten und Quellen prüfen|Verificar fatos e citações
blog-seo-check page|發布前 SEO 檢查|Prepublication SEO check|公開前の SEO 確認|게시 전 SEO 검사|SEO antes de publicar|SEO avant publication|SEO vor Veröffentlichung|SEO antes de publicar|title · description · Open Graph
blog-analyze review|文章品質評估|Article quality review|記事の品質評価|글 품질 평가|Calidad del artículo|Qualité de l’article|Artikelqualität prüfen|Qualidade do artigo|SEO · GEO
blog-geo citation|文章引用檢查|Article citation review|記事の引用チェック|글 인용 검토|Citas del artículo|Citations de l’article|Artikelzitate prüfen|Citações do artigo
blog-schema markup|文章 JSON-LD|Article JSON-LD|記事の JSON-LD|글 JSON-LD|JSON-LD de artículos|JSON-LD d’article|Artikel-JSON-LD|JSON-LD de artigo|BlogPosting · Person · Organization
blog-strategy strategy|部落格內容策略|Blog strategy|ブログ戦略|블로그 콘텐츠 전략|Estrategia del blog|Stratégie du blog|Blogstrategie|Estratégia do blog
blog-calendar calendar|編輯日曆|Editorial calendar|編集カレンダー|편집 일정|Calendario editorial|Calendrier éditorial|Redaktionskalender|Calendário editorial
blog-cluster cluster|系列文章規劃|Plan an article series|連載記事の企画|시리즈 글 기획|Serie de artículos|Série d’articles|Artikelserie planen|Série de artigos
blog-audit audit|部落格全站稽核|Blog content audit|ブログ全体の監査|블로그 전체 점검|Auditoría del blog|Audit du blog|Blog-Audit|Auditoria do blog
blog-cannibalization conflict|文章關鍵字衝突|Keyword cannibalization|記事間のキーワード競合|글 간 키워드 중복|Canibalización de palabras clave|Concurrence entre articles|Keyword-Kannibalisierung|Canibalização de palavras-chave
blog-decay decline|文章流量衰退|Declining article traffic|記事の流入減少|글 유입 감소|Pérdida de tráfico en artículos|Baisse du trafic des articles|Sinkende Artikelzugriffe|Queda no tráfego dos artigos|GSC
blog-discourse community|近期讀者討論|Recent reader discussions|最近の読者の議論|최근 독자 토론|Conversaciones recientes|Discussions récentes|Aktuelle Leserdiskussionen|Discussões recentes
blog-brand voice|品牌編輯規範|Brand editorial guidelines|ブランド編集方針|브랜드 편집 지침|Guía editorial de marca|Charte éditoriale de marque|Markenrichtlinien für Texte|Guia editorial da marca
blog-persona voice|寫作角色設定|Author persona|書き手の設定|필자 페르소나|Perfil de autor|Profil d’auteur|Autorenprofil|Perfil de autor
blog-style voice|擷取寫作風格|Extract writing style|文体の抽出|문체 분석|Extraer el estilo|Analyser le style|Schreibstil analysieren|Analisar estilo de escrita
blog-taxonomy architecture|分類與標籤整理|Categories and tags|カテゴリーとタグの整理|카테고리 및 태그 정리|Categorías y etiquetas|Catégories et étiquettes|Kategorien und Tags|Categorias e tags|CMS
blog-repurpose repurpose|一文多用|Repurpose an article|記事の再活用|글 재활용|Reutilizar un artículo|Décliner un article|Artikel weiterverwerten|Reaproveitar um artigo
blog-translate translate|文章翻譯|Translate an article|記事の翻訳|글 번역|Traducir un artículo|Traduire un article|Artikel übersetzen|Traduzir um artigo
blog-localize localize|市場在地化|Adapt for a market|市場に合わせたローカライズ|시장별 현지화|Adaptación al mercado|Adaptation au marché|Für einen Markt lokalisieren|Adaptação ao mercado
blog-multilingual translate|多語內容套件|Multilingual content kit|多言語コンテンツ一式|다국어 콘텐츠 패키지|Contenido multilingüe|Contenu multilingue|Mehrsprachiges Inhaltspaket|Conteúdo multilíngue|hreflang
blog-locale-audit locale|多語文章核對|Check localized articles|翻訳記事の照合|다국어 글 검수|Revisar versiones locales|Vérifier les versions locales|Sprachfassungen prüfen|Revisar versões locais|hreflang · canonical
blog-google analytics|文章 Google 數據|Google data for articles|記事の Google データ|글별 Google 데이터|Datos de Google por artículo|Données Google par article|Google-Daten pro Artikel|Dados do Google por artigo|GSC · GA4 · CrUX
blog-notebooklm facts|NotebookLM 資料查核|Check NotebookLM sources|NotebookLM の出典確認|NotebookLM 출처 검증|Fuentes de NotebookLM|Sources NotebookLM|NotebookLM-Quellen prüfen|Fontes do NotebookLM|NotebookLM
blog-flow strategy|FLOW 寫作流程|FLOW writing process|FLOW 執筆プロセス|FLOW 글쓰기 절차|Proceso editorial FLOW|Rédaction avec FLOW|FLOW-Schreibprozess|Processo de escrita FLOW
blog-image visual|文章配圖設計|Article illustrations|記事の挿絵設計|글 이미지 기획|Ilustraciones del artículo|Illustrations d’article|Artikelbilder planen|Ilustrações do artigo|Gemini
blog-audio audio|文章音訊改編|Adapt an article for audio|記事の音声化|글 오디오 각색|Adaptación a audio|Adaptation audio|Audioversion planen|Adaptação para áudio|Gemini TTS · MP3
blog-chart chart|文章內嵌圖表|Inline article charts|記事内の図表|글 내 차트|Gráficos para artículos|Graphiques intégrés|Diagramme im Artikel|Gráficos no artigo|SVG
`)

add(`
ads triage|廣告任務分流|Choose an advertising task|広告タスクの選択|광고 작업 선택|Elegir tarea publicitaria|Choisir une tâche publicitaire|Werbeaufgabe wählen|Escolher tarefa de publicidade
ads-plan media|廣告投放計畫|Media plan|広告配信計画|광고 집행 계획|Plan de medios|Plan média|Mediaplan|Plano de mídia
ads-create creative|廣告文案與創意|Ad copy and concepts|広告コピーと企画|광고 문안과 콘셉트|Textos y conceptos publicitarios|Textes et concepts publicitaires|Anzeigentexte und Ideen|Textos e conceitos de anúncios
ads-math returns|廣告報酬試算|Ad return calculator|広告収益の試算|광고 수익 계산|Calcular la rentabilidad|Calcul du rendement|Werberendite berechnen|Calcular retorno dos anúncios|CPA · ROAS
ads-meta channel|Meta 廣告診斷|Meta ads audit|Meta 広告の診断|Meta 광고 진단|Auditoría de Meta Ads|Audit Meta Ads|Meta-Anzeigen prüfen|Auditoria de Meta Ads|Facebook · Instagram · Meta Pixel
ads-google channel|Google Ads 診斷|Google Ads audit|Google 広告の診断|Google Ads 진단|Auditoría de Google Ads|Audit Google Ads|Google Ads prüfen|Auditoria de Google Ads|Search · Shopping · PMax · Demand Gen
ads-landing journey|廣告到達頁檢查|Ad landing page review|広告の遷移先を確認|광고 방문 페이지 검토|Revisar página de destino|Vérifier la page de destination|Landingpage prüfen|Revisar página de destino
ads-audit auditAds|跨平台帳戶稽核|Cross-channel account audit|媒体横断の広告監査|채널별 계정 감사|Auditoría multicanal|Audit multicanal|Kanalübergreifendes Audit|Auditoria multicanal|claude-ads-core
ads-attribution attribution|轉換歸因比對|Reconcile conversions|コンバージョンの照合|전환 기여도 대조|Conciliar conversiones|Rapprocher les conversions|Conversions abgleichen|Conciliar conversões|GA4
ads-server-side-tracking tracking|伺服器端事件查核|Server-side event checks|サーバー側イベントの照合|서버 측 이벤트 확인|Eventos de servidor|Événements côté serveur|Serverseitige Ereignisse|Eventos no servidor|sGTM · Meta CAPI · TikTok Events API
ads-budget budget|預算與出價分配|Budget and bid allocation|予算と入札の配分|예산 및 입찰 배분|Reparto de presupuesto y pujas|Budget et enchères|Budget und Gebote|Orçamento e lances
ads-test experiment|廣告 A/B 測試|Ad A/B tests|広告の A/B テスト|광고 A/B 테스트|Pruebas A/B de anuncios|Tests A/B publicitaires|A/B-Tests für Anzeigen|Testes A/B de anúncios
ads-dna voice|品牌與賣點整理|Brand and selling points|ブランドと訴求点の整理|브랜드와 판매 포인트|Marca y argumentos de venta|Marque et arguments de vente|Marke und Kaufargumente|Marca e argumentos de venda
ads-creative assets|廣告素材審查|Ad creative review|広告素材レビュー|광고 소재 검토|Revisión de creatividades|Analyse des créations|Werbemittel prüfen|Análise de criativos
ads-generate visual|廣告圖片製作|Ad image brief|広告画像の制作指示|광고 이미지 제작안|Guía de imágenes publicitarias|Brief visuel publicitaire|Anzeigenbilder planen|Briefing de imagens de anúncios
ads-photoshoot visual|商品攝影規劃|Product photoshoot plan|商品撮影の計画|제품 촬영 계획|Plan de fotografía de producto|Plan de photos produit|Produktshooting planen|Plano de fotografia de produto
ads-competitor comparison|競品廣告研究|Competitor ad research|競合広告調査|경쟁사 광고 조사|Anuncios de la competencia|Publicités concurrentes|Wettbewerberanzeigen|Anúncios da concorrência
ads-launch launch|廣告上線草案|Campaign launch draft|広告公開の準備案|캠페인 출시 초안|Borrador de campaña|Projet de lancement|Kampagnenstart planen|Rascunho de lançamento
ads-monitor monitor|投放快照複查|Compare delivery reports|配信レポートの比較|집행 보고서 비교|Comparar informes de difusión|Comparer les rapports de diffusion|Auslieferung vergleichen|Comparar relatórios de veiculação
ads-optimize optimize|廣告最佳化草案|Ad optimization proposal|広告改善案|광고 최적화 제안|Propuesta de optimización|Proposition d’optimisation|Optimierungsvorschlag|Proposta de otimização
ads-report report|廣告成效報告|Campaign performance report|広告実績レポート|광고 실적 보고서|Informe de campaña|Bilan de campagne|Kampagnenbericht|Relatório da campanha|Claude Ads · JSON
ads-setup setup|廣告專案建檔|Advertising project setup|広告案件の初期設定|광고 프로젝트 설정|Configurar proyecto publicitario|Cadrer le projet publicitaire|Werbeprojekt einrichten|Configurar projeto de anúncios
ads-research facts|廣告規則複查|Ad policy review|広告規定の確認|광고 정책 검토|Revisión de políticas publicitarias|Vérifier les règles publicitaires|Werberichtlinien prüfen|Revisar políticas de anúncios
ads-validate validate|廣告結果驗證|Validate ad results|広告結果の検証|광고 결과 검증|Validar resultados|Valider les résultats|Werbeergebnisse validieren|Validar resultados|claude-ads-core · JSON
ads-youtube channel|YouTube 影片廣告|YouTube video ads|YouTube 動画広告|YouTube 동영상 광고|Anuncios de YouTube|Publicités YouTube|YouTube-Videoanzeigen|Anúncios do YouTube|Shorts · In-stream · Bumper · TV
ads-tiktok channel|TikTok 廣告診斷|TikTok ads audit|TikTok 広告の診断|TikTok 광고 진단|Auditoría de TikTok Ads|Audit TikTok Ads|TikTok-Anzeigen prüfen|Auditoria de TikTok Ads|Smart+ · Spark Ads · TikTok Shop
ads-linkedin channel|LinkedIn 潛在客戶診斷|LinkedIn lead quality|LinkedIn 見込み客の評価|LinkedIn 리드 품질 진단|Calidad de leads en LinkedIn|Qualité des leads LinkedIn|LinkedIn-Leadqualität|Qualidade de leads no LinkedIn|B2B · Lead Gen Forms
ads-microsoft channel|Microsoft 廣告診斷|Microsoft Ads audit|Microsoft 広告の診断|Microsoft 광고 진단|Auditoría de Microsoft Ads|Audit Microsoft Ads|Microsoft Ads prüfen|Auditoria de Microsoft Ads|Bing · Audience Network · UET
ads-apple channel|Apple 應用程式廣告|Apple app ads|Apple アプリ広告|Apple 앱 광고|Anuncios de apps de Apple|Annonces d’apps Apple|Apple-App-Anzeigen|Anúncios de apps da Apple|App Store · Apple Ads
ads-amazon channel|Amazon 廣告診斷|Amazon ads audit|Amazon 広告の診断|Amazon 광고 진단|Auditoría de Amazon Ads|Audit Amazon Ads|Amazon-Anzeigen prüfen|Auditoria de Amazon Ads|ASIN · ACoS · TACoS
ads-pinterest channel|Pinterest 廣告診斷|Pinterest ads audit|Pinterest 広告の診断|Pinterest 광고 진단|Auditoría de Pinterest Ads|Audit Pinterest Ads|Pinterest-Anzeigen prüfen|Auditoria de Pinterest Ads|Pin · Catalogs · Pinterest Tag
ads-reddit channel|Reddit 廣告診斷|Reddit ads audit|Reddit 広告の診断|Reddit 광고 진단|Auditoría de Reddit Ads|Audit Reddit Ads|Reddit-Anzeigen prüfen|Auditoria de Reddit Ads|Subreddits · Conversation Ads
ads-snapchat channel|Snapchat 廣告診斷|Snapchat ads audit|Snapchat 広告の診断|Snapchat 광고 진단|Auditoría de Snapchat Ads|Audit Snapchat Ads|Snapchat-Anzeigen prüfen|Auditoria de Snapchat Ads|AR Lens · Snap Pixel
ads-x channel|X 廣告診斷|X ads audit|X 広告の診断|X 광고 진단|Auditoría de X Ads|Audit X Ads|X-Anzeigen prüfen|Auditoria de X Ads|X / Twitter
`)

add(`
seo-mk-audit decline|流量下滑排查|Investigate traffic loss|流入減少の調査|유입 감소 원인 조사|Investigar caídas de tráfico|Analyser une baisse de trafic|Traffic-Verlust untersuchen|Investigar queda de tráfego
seo-mk-ai citation|AI 回答引用|Citations in AI answers|AI 回答での引用|AI 답변 인용|Citas en respuestas de IA|Citations dans les réponses IA|Quellen in KI-Antworten|Citações em respostas de IA
seo-mk-programmatic template|批次頁面範本|Page templates at scale|一括生成テンプレート|대량 페이지 템플릿|Plantillas a escala|Modèles de pages en série|Vorlagen für Seitenserien|Modelos de página em escala
seo-mk-schema markup|複合式搜尋結果標記|Rich result markup|リッチリザルトのマークアップ|리치 결과 마크업|Marcado de resultados enriquecidos|Balisage des résultats enrichis|Markup für Rich-Suchergebnisse|Marcação de resultados avançados|JSON-LD
seo-mk-architecture architecture|網站架構圖|Site architecture map|サイト構造図|사이트 구조도|Arquitectura del sitio|Architecture du site|Website-Struktur|Arquitetura do site
seo-mk-links outreach|外部連結開發|Link building opportunities|リンク獲得機会|백링크 확보 기회|Oportunidades de enlaces|Pistes de liens entrants|Linkaufbau planen|Oportunidades de links
seo-mk-strategy strategy|內容機會排序|Prioritize content ideas|コンテンツの優先順位|콘텐츠 우선순위|Priorizar contenidos|Prioriser les contenus|Inhalte priorisieren|Priorizar conteúdos
seo-mk-profile comparison|競品搜尋檔案|Competitor search profile|競合の検索プロフィール|경쟁사 검색 프로필|Perfil SEO de competidores|Profil SEO concurrent|SEO-Wettbewerbsprofil|Perfil de busca da concorrência
seo-mk-alternatives comparison|比較頁規劃|Plan an alternatives page|代替案ページの設計|대안 비교 페이지 기획|Página de alternativas|Page d’alternatives|Alternativenseite planen|Página de alternativas
seo-mk-analytics attribution|自然流量歸因|Organic attribution|自然検索の貢献度|자연 유입 기여도|Atribución orgánica|Attribution du trafic naturel|Organische Attribution|Atribuição orgânica|GA4
seo-mk-directory directory|產業目錄篩選|Choose industry directories|業界ディレクトリの選定|산업별 디렉터리 선정|Elegir directorios sectoriales|Choisir des annuaires sectoriels|Branchenverzeichnisse wählen|Escolher diretórios setoriais
seo-mk-tools tool|引流工具設計|Plan a search-driven tool|検索向けツールの設計|검색 유입 도구 설계|Diseñar una herramienta SEO|Concevoir un outil utile|SEO-Tool konzipieren|Planejar ferramenta de atração
seo-fc-audit audit|檢索快照稽核|Crawl snapshot audit|クロール結果の監査|크롤링 결과 감사|Auditoría del rastreo|Audit des captures du site|Crawl-Ergebnisse prüfen|Auditoria do rastreamento|Firecrawl · JSON
seo-fc-search intent|搜尋結果取樣|Sample search results|検索結果のサンプリング|검색 결과 표본 분석|Muestra de resultados|Échantillon de résultats|Suchergebnisse auswerten|Amostra de resultados|Firecrawl · SERP
seo-fc-scrape extract|擷取網頁正文|Extract page content|ページ本文の抽出|페이지 본문 추출|Extraer contenido web|Extraire le texte d’une page|Seiteninhalt extrahieren|Extrair conteúdo da página|Firecrawl · Markdown
seo-fc-intel change|競品頁面變化|Competitor page changes|競合ページの変更|경쟁사 페이지 변경|Cambios en páginas rivales|Évolution des pages concurrentes|Änderungen bei Wettbewerbern|Mudanças nas páginas concorrentes|Firecrawl
seo-fc-qa journey|頁面體驗複查|Page experience review|ページ体験の確認|페이지 경험 검토|Experiencia de página|Expérience de navigation|Nutzererlebnis prüfen|Experiência na página|Firecrawl
seo-sr-domain analytics|網域概覽|Domain overview|ドメイン概要|도메인 개요|Resumen del dominio|Aperçu du domaine|Domain-Überblick|Visão geral do domínio|Semrush · Domain Overview
seo-sr-keywords keywords|關鍵字潛力|Keyword potential|キーワードの可能性|키워드 잠재력|Potencial de palabras clave|Potentiel des mots-clés|Keyword-Potenzial|Potencial das palavras-chave|Semrush · KD
seo-sr-organic keywords|自然排名機會|Organic ranking opportunities|自然検索の順位改善機会|자연 검색 순위 개선 기회|Oportunidades de posicionamiento|Opportunités de positionnement|Chancen für bessere Rankings|Oportunidades de posição orgânica|Semrush · Organic Research
seo-sr-backlinks links|反向連結來源分析|Backlink sources|被リンク元の分析|백링크 출처|Origen de los enlaces|Origine des liens entrants|Backlink-Quellen|Origem dos backlinks|Semrush · Backlink Analytics
seo-sr-competitors gap|競品關鍵字缺口|Competitor keyword gaps|競合とのキーワード差|경쟁사 키워드 격차|Brecha de palabras clave|Écart de mots-clés|Keyword-Lücken|Lacunas de palavras-chave|Semrush · Keyword Gap
seo-sr-audit audit|網站問題清單|Site issue inventory|サイトの問題一覧|사이트 문제 목록|Problemas del sitio|Liste des erreurs du site|Website-Fehlerliste|Problemas do site|Semrush · Site Audit
seo-sr-position change|排名變動追蹤|Track ranking changes|検索順位の変動追跡|순위 변화 추적|Cambios de posición|Suivi des positions|Rankingverlauf|Mudanças de posição|Semrush · Position Tracking
seo-sr-traffic analytics|流量管道比較|Compare traffic channels|流入チャネルの比較|유입 채널 비교|Comparar canales de tráfico|Comparer les canaux|Traffic-Kanäle vergleichen|Comparar canais de tráfego|Semrush · Traffic Analytics
seo-site-review review|網站審稿|Site copy review|サイト原稿の校閲|사이트 원고 검토|Revisión de textos web|Relecture du site|Webtexte prüfen|Revisão de textos do site
`)

// Each language line has a short task, required input, deliverable and a
// practical check. These texts are for the card UI, never the backend prompt.
const profiles = new Map()
function profile(id, rows) {
  const variants=rows.trim().split('\n').map(line=>line.split('|'))
  if (profiles.has(id) || variants.length !== languages.length || variants.some(row=>row.length !== 4 || row.some(text=>!text.trim()))) throw Error('Invalid task profile ' + id)
  profiles.set(id,variants)
}


// Confirmations and checking prerequisites stay explicit on every localized card.
const notes = {
  firecrawl: ['只讀取既有快照，不會呼叫 Firecrawl API 或消耗擷取額度。','Uses supplied snapshots. No Firecrawl API calls or crawl credits.','提供された記録のみ使用します。Firecrawl API や取得枠は使いません。','제공한 스냅샷만 사용합니다. Firecrawl API나 크레딧을 쓰지 않습니다.','Usa capturas aportadas. No llama a la API de Firecrawl ni consume créditos.','Utilise les captures fournies sans appel à Firecrawl ni dépense de crédits.','Nutzt vorhandene Aufnahmen ohne Firecrawl-API oder Crawl-Guthaben.','Usa capturas fornecidas sem chamar a API do Firecrawl nem consumir créditos.'],
  semrush: ['使用 Semrush 匯出的 CSV 或 TSV，不會登入或發出付費查詢。','Use a Semrush CSV or TSV export. No login or paid queries.','Semrush の CSV または TSV を使用します。ログインや有料検索は行いません。','Semrush CSV 또는 TSV를 사용합니다. 로그인이나 유료 조회는 하지 않습니다.','Usa un CSV o TSV de Semrush. Sin inicio de sesión ni consultas de pago.','Utilisez un export CSV ou TSV de Semrush. Aucun accès au compte ni requête payante.','CSV oder TSV aus Semrush verwenden. Keine Anmeldung oder kostenpflichtige Abfrage.','Use um CSV ou TSV do Semrush. Sem login nem consultas pagas.'],
  marketing:['實測數字須附對應報表。','Supply the matching report for measured figures.','実測値には対応するレポートが必要です。','실측값에는 해당 보고서가 필요합니다.','Adjunta el informe que respalda las cifras.','Joignez le rapport justifiant les chiffres.','Messwerte mit dem passenden Bericht belegen.','Inclua o relatório que comprova os números.'],
  site:['先標明缺少來源的說法。','Flag unsupported claims before editing.','編集前に出典がない記述を明示します。','수정 전 근거 없는 주장을 표시하세요.','Señala las afirmaciones sin fuente antes de editar.','Signalez les affirmations sans source avant la révision.','Unbelegte Aussagen vor der Bearbeitung markieren.','Marque as alegações sem fonte antes de editar.'],
  external:['請提供授權匯出或來源。外部存取或付費操作需另行許可。','Provide an authorized export or source. External access and paid actions require separate permission.','許可済みの資料を用意してください。外部アクセスや課金には別途承認が必要です。','허가된 자료를 제공하세요. 외부 접근과 유료 작업에는 별도 승인이 필요합니다.','Aporta fuentes o informes autorizados. El acceso externo y los pagos requieren permiso aparte.','Utilisez des sources autorisées. Tout accès externe ou payant exige un accord distinct.','Freigegebene Quellen verwenden. Externe Zugriffe und Kosten separat genehmigen lassen.','Use fontes autorizadas. Acesso externo e ações pagas exigem permissão separada.'],
  evidence:['結論須有可查證的原始資料。缺少證據時標為待確認。','Verify findings against original records. Mark gaps as unverified.','一次資料と照合し、根拠が足りない箇所は未確認とします。','원자료로 검증하고 근거가 부족하면 미확인으로 표시하세요.','Contrasta con las fuentes y señala lo que falta por verificar.','Vérifiez les sources et signalez ce qui reste à confirmer.','Mit Originaldaten abgleichen und offene Punkte kennzeichnen.','Confira os registros originais e sinalize o que falta verificar.']
}

// Task-specific prerequisites take priority over the general provider note.
const requirements = new Map()
function requireFor(ids, line) {
  const variants=line.split('|')
  if (variants.length !== languages.length || variants.some(text=>!text.trim())) throw Error('Invalid prerequisites for ' + ids)
  for (const id of ids.split(' ')) {
    if (!titles.has(id) || requirements.has(id)) throw Error('Unknown or duplicate prerequisite for ' + id)
    requirements.set(id,variants)
  }
}
requireFor('seo-geo', '需有原始回答與來源記錄才能確認引用。|Verify citations only with recorded answers and their sources.|引用の確認には回答原文と出典の記録が必要です。|인용 확인에는 답변 원문과 출처 기록이 필요합니다.|Verifica las citas con respuestas reales y sus fuentes.|Vérifiez les citations avec les réponses d’origine et leurs sources.|Prüfe Zitate anhand aufgezeichneter Antworten und Quellen.|Confira as citações com as respostas originais e as fontes.')
requireFor('seo-technical seo-sitemap', '實際索引狀態需由搜尋平台的報表佐證。|Verify indexing with a search engine report.|登録の有無は検索サービスのレポートで確認します。|실제 색인 여부는 검색 엔진 보고서로 확인하세요.|Comprueba la indexación con un informe del buscador.|Confirmez l’indexation avec un rapport du moteur.|Prüfe die Indexierung mit einem Bericht der Suchmaschine.|Confirme a indexação pelo relatório do buscador.')
requireFor('seo-shopify', '簽署檢索請求需商店管理員授權並設定 Crawler Access。|Signed crawls require store administrator approval and Crawler Access setup.|署名付きクロールには管理者の承認と Crawler Access 設定が必要です。|서명된 크롤링에는 관리자 승인과 Crawler Access 설정이 필요합니다.|El rastreo firmado requiere permiso del administrador y configurar Crawler Access.|Une exploration signée exige un accord administrateur et la configuration de Crawler Access.|Signierte Crawls benötigen die Freigabe der Shopverwaltung und eingerichteten Crawler Access.|O rastreamento assinado exige aprovação do administrador e configuração do Crawler Access.')
requireFor('seo-content-brief seo-sxo seo-cluster blog-brief blog-cluster', '請提供目標地區的搜尋結果樣本。|Use sample search results from the target region.|対象地域の検索結果サンプルを用意します。|대상 지역의 검색 결과 표본을 준비하세요.|Usa una muestra de resultados de la región objetivo.|Utilisez un échantillon de résultats de la région ciblée.|Nutze Suchergebnisse aus der Zielregion.|Use uma amostra de resultados da região de interesse.')
requireFor('blog-analyze blog-audit', '標準評分需本機文章分析器和 Python。|Standard scoring requires the local article analyzer and Python.|標準評価にはローカルの記事分析ツールと Python が必要です。|표준 평가에는 로컬 글 분석기와 Python이 필요합니다.|La puntuación estándar requiere el analizador local de artículos y Python.|La notation standard exige l’analyseur local d’articles et Python.|Die Standardbewertung erfordert den lokalen Artikelanalysator und Python.|A pontuação padrão exige o analisador local de artigos e Python.')
requireFor('blog-chart','請從 blog-write 或 blog-rewrite 開啟並提供可查證數據。|Use blog-write or blog-rewrite and supply verifiable data.|blog-write または blog-rewrite から使用し、検証可能なデータを用意します。|blog-write 또는 blog-rewrite에서 검증 가능한 데이터를 사용하세요.|Usa blog-write o blog-rewrite y aporta datos verificables.|Passez par blog-write ou blog-rewrite avec des données vérifiables.|Über blog-write oder blog-rewrite mit prüfbaren Daten aufrufen.|Use blog-write ou blog-rewrite com dados verificáveis.')
requireFor('blog-audio','製作 MP3 需 Gemini TTS 和付費許可。|MP3 generation requires Gemini TTS and explicit spending approval.|MP3 生成には Gemini TTS と課金の許可が必要です。|MP3 생성에는 Gemini TTS와 명시적 결제 승인이 필요합니다.|Generar MP3 requiere Gemini TTS y autorización de pago.|La création de MP3 exige Gemini TTS et une autorisation de paiement.|MP3-Erstellung erfordert Gemini TTS und eine ausdrückliche Kostenfreigabe.|Gerar MP3 exige Gemini TTS e autorização explícita de pagamento.')
requireFor('blog-image seo-image-gen ads-generate ads-photoshoot','製作圖片需有使用權的素材與工具，使用付費額度前需另行核准。|Use licensed assets and an image tool. Get approval before spending credits.|利用許諾のある素材と画像ツールが必要です。クレジット消費は事前に承認を得ます。|사용 권한이 있는 자료와 이미지 도구를 준비하고 크레딧 사용 전 승인을 받으세요.|Usa recursos autorizados y una herramienta de imagen. Obtén permiso antes de gastar créditos.|Utilisez des visuels autorisés et un outil adapté. Demandez un accord avant toute dépense de crédits.|Nutze freigegebene Bilder und ein Bildwerkzeug. Lass den Verbrauch von Guthaben zuvor genehmigen.|Use materiais autorizados e uma ferramenta de imagem. Peça aprovação antes de gastar créditos.')
requireFor('ads-server-side-tracking ads-linkedin ads-apple','僅使用去識別樣本。切勿提供權杖或客戶個資。|Use redacted samples. Never include tokens or personal customer data.|匿名化したサンプルを使用し、トークンや顧客の個人情報は除いてください。|비식별 표본만 사용하세요. 토큰이나 고객 개인정보는 포함하지 마세요.|Usa muestras anonimizadas. Excluye tokens y datos personales.|Utilisez des exemples anonymisés sans jetons ni données personnelles.|Verwende anonymisierte Beispiele ohne Tokens oder persönliche Kundendaten.|Use amostras anonimizadas sem tokens ou dados pessoais de clientes.')
requireFor('ads-math', '納入商品、履約及其他可變成本。|Include product, fulfillment and other variable costs.|商品原価、配送などの変動費を含めます。|상품 원가, 주문 처리비와 기타 변동비를 포함하세요.|Incluye producto, preparación de pedidos y otros costes variables.|Incluez le coût du produit, de la préparation et les autres frais variables.|Berücksichtige Warenkosten, Auftragsabwicklung und weitere variable Kosten.|Inclua produto, atendimento de pedidos e outros custos variáveis.')
requireFor('ads-meta','請另用商店訂單紀錄核對平台轉換。|Reconcile reported conversions against independent store order records.|媒体の成果を店舗の独立した注文記録と照合します。|플랫폼 전환을 별도 매장 주문 기록과 대조하세요.|Contrasta las conversiones con los pedidos de la tienda.|Recoupez les conversions avec le registre des commandes de la boutique.|Gleiche Conversions mit unabhängigen Bestelldaten des Shops ab.|Compare as conversões com os pedidos registrados pela loja.')
requireFor('ads-amazon', '計算 TACoS 還需同一期間的總銷售額。|TACoS also requires total sales for the same period.|TACoS には同期間の総売上も必要です。|TACoS에는 같은 기간의 총매출도 필요합니다.|El TACoS requiere las ventas totales del mismo período.|Le TACoS exige les ventes totales de la même période.|Für TACoS ist der Gesamtumsatz im selben Zeitraum erforderlich.|O TACoS exige as vendas totais do mesmo período.')

export function localizeCatalog(cards, lang) {
  const index = languages.indexOf(lang)
  return cards.map(card => {
    const entry = titles.get(card.id)
    if (index < 0 || !entry) return {...card}
    const {profile: kind,labels,terms} = entry
    const title = labels[index]
    const [description,input,output,guide] = profiles.get(kind)[index]
    const warning = requirements.get(card.id) ?? (Object.hasOwn(notes,card.provider) ? notes[card.provider] : notes[card.group === 'ads' || terms ? 'external' : 'evidence'])
    const result = {...card,title,description:terms ? description+' '+terms : description,
      input:terms ? input+' · '+terms : input,output,guide,needs:card.needs ? warning[index] : ''}
    if(card.provider === 'site') result.providerName=title
    return result
  })
}

const routeLabels = new Map()
function route(id, rows) {
  const pairs = rows.trim().split('\n').map(line=>line.split('|'))
  if (pairs.length !== languages.length || pairs.some(pair=>pair.length !== 2)) throw Error('Invalid route translations for ' + id)
  routeLabels.set(id,pairs)
}
export function localizeRoutes(routes, lang) {
  const index = languages.indexOf(lang)
  return Object.fromEntries(Object.entries(routes).map(([id, original]) => {
    const pair = routeLabels.get(id)?.[index]
    return [id, pair ? {...original, name:pair[0],goal:pair[1]} : {...original}]
  }))
}

route('story', `
從搜尋詞到文章|從讀者的問題出發，先檢查現有頁面，再決定要補充舊文或撰寫新稿。
From query to article|Start with the reader’s question. Check existing pages before choosing an update or a new article.
検索語から記事へ|読者の疑問を整理し、既存ページを確認してから加筆か新規執筆かを決めます。
검색어에서 글까지|독자의 질문과 기존 페이지를 확인한 뒤 보완할지 새로 쓸지 결정하세요.
De la consulta al artículo|Revisa la pregunta del lector y las páginas existentes antes de actualizar o escribir un artículo.
De la requête à l’article|Partez de la question du lecteur. Examinez les pages existantes avant de choisir entre révision et création.
Von der Suchanfrage zum Artikel|Prüfe die Leserfrage und vorhandene Seiten. Entscheide dann, ob ein Update oder ein neuer Text sinnvoll ist.
Da busca ao artigo|Confira a pergunta do leitor e as páginas existentes antes de decidir entre atualizar e escrever um novo artigo.
`)
route('store', `
商店搜尋健檢|先看頁面是否清楚，再檢查技術障礙、結構化資料及 AI 引用依據。
Store SEO checkup|Check clarity, technical barriers, structured data and passages that could support AI answers.
ストアの検索診断|ページの読みやすさ、技術的な障害、構造化データ、AI が引用できる根拠を確認します。
쇼핑몰 검색 점검|페이지의 명확성, 기술 문제, 구조화 데이터와 AI 답변의 근거를 확인하세요.
Revisión SEO de la tienda|Comprueba la claridad, las barreras técnicas, los datos estructurados y las fuentes para respuestas de IA.
Bilan SEO de la boutique|Vérifiez la clarté, les blocages techniques, les données structurées et les passages citables par une IA.
SEO-Check für Shops|Prüfe Verständlichkeit, technische Hürden, strukturierte Daten und Belege für KI-Antworten.
Revisão de SEO da loja|Confira a clareza, as barreiras técnicas, os dados estruturados e os trechos que fundamentam respostas de IA.
`)
route('social', `
文章轉廣告|保留原文，整理有依據的賣點，擬定廣告並檢查到達頁。
From article to ad|Keep the source text, extract supported claims, draft an ad and check the landing page.
記事から広告へ|原文を残し、裏付けのある訴求点で広告案を作り、遷移先も確認します。
글을 광고로 전환|원문을 보존하고 근거 있는 장점으로 광고 초안을 만든 뒤 방문 페이지를 확인하세요.
Del artículo al anuncio|Conserva el original, extrae argumentos verificables, redacta el anuncio y revisa la página de destino.
De l’article à l’annonce|Conservez le texte initial, retenez les arguments vérifiables, rédigez une annonce et vérifiez sa destination.
Vom Artikel zur Anzeige|Bewahre den Originaltext auf, entwirf eine Anzeige mit belegten Aussagen und prüfe die Landingpage.
Do artigo ao anúncio|Preserve o original, extraia argumentos verificáveis, redija o anúncio e confira a página de destino.
`)
route('campaign', `
廣告回顧與最佳化|核對資料與轉換定義，提出有依據的調整草案、測試期間與停止條件。
Campaign review|Verify data sources and conversion definitions. Propose a change, a test window and a stopping rule.
広告の振り返りと改善|データ源と成果の定義を確認し、根拠のある改善案、検証期間、停止条件を示します。
광고 검토 및 개선|출처와 전환 정의를 확인하고 근거에 따라 개선안, 시험 기간과 중단 조건을 제안하세요.
Revisión de campañas|Verifica las fuentes y la definición de conversión. Propón ajustes, un periodo de prueba y un criterio de parada.
Bilan des campagnes|Vérifiez les sources et la définition des conversions. Proposez un ajustement, une durée de test et un critère d’arrêt.
Kampagnenauswertung|Prüfe Datenquellen und Conversion-Definitionen. Schlage eine Änderung, einen Testzeitraum und ein Abbruchkriterium vor.
Revisão de campanhas|Confira fontes e definições de conversão. Proponha um ajuste, um prazo de teste e um critério de parada.
`)
route('update', `
更新舊文|保留網址及原有搜尋意圖，找出缺口，提出改稿和發布前檢查項目。
Refresh an article|Keep the URL and original search intent. Identify gaps, draft revisions and list prepublication checks.
既存記事の更新|URL と検索意図を保ち、不足を補う修正案と公開前の確認項目を作ります。
기존 글 업데이트|URL과 검색 의도를 유지하고 누락된 내용, 수정안과 게시 전 확인 사항을 정리하세요.
Actualizar un artículo|Conserva la URL y la intención original. Detecta carencias, prepara cambios y enumera las comprobaciones previas.
Actualiser un article|Conservez l’URL et l’intention initiale. Relevez les lacunes, proposez une révision et les contrôles avant publication.
Artikel aktualisieren|Behalte URL und Suchintention bei. Finde Lücken, entwirf Änderungen und plane die Prüfung vor Veröffentlichung.
Atualizar um artigo|Mantenha o URL e a intenção original. Identifique lacunas, prepare uma revisão e liste as verificações antes de publicar.
`)
route('research', `
從關鍵字到網站架構|從 Semrush 詞表篩選機會，依意圖安排內容、頁面和內部連結。
From keywords to site structure|Find opportunities in a Semrush export. Group content by intent and plan pages and internal links.
検索語からサイト構成へ|Semrush の一覧から候補を選び、検索意図別にコンテンツ、ページ、内部リンクを設計します。
키워드에서 사이트 구조까지|Semrush 내보내기에서 기회를 찾고 의도에 따라 콘텐츠, 페이지와 내부 링크를 구성하세요.
De las palabras clave a la estructura|Busca oportunidades en Semrush y organiza contenidos, páginas y enlaces internos por intención.
Des mots-clés à la structure|Repérez les opportunités dans un export Semrush. Organisez les contenus, les pages et les liens internes par intention.
Von Keywords zur Struktur|Finde Chancen im Semrush-Export. Ordne Inhalte, Seiten und interne Links nach Suchintention.
Das palavras-chave à estrutura|Encontre oportunidades na exportação do Semrush. Organize conteúdo, páginas e links internos por intenção.
`)
route('snapshots', `
從快照到 AI 引用|閱讀 Firecrawl 快照，核對結構化標記，找出有依據且可供引用的回答。
From snapshots to AI citations|Read Firecrawl snapshots, verify markup and identify answers supported by the page.
スナップショットから AI 引用へ|Firecrawl の記録から構造化データを確認し、根拠があり引用できる回答を探します。
스냅샷에서 AI 인용까지|Firecrawl 스냅샷을 읽고 구조화 마크업과 인용 가능한 답변의 근거를 확인하세요.
De capturas a citas de IA|Revisa las capturas de Firecrawl y los datos estructurados. Localiza respuestas respaldadas por la página.
Des captures aux citations IA|Lisez les captures Firecrawl, vérifiez le balisage et relevez les réponses étayées par la page.
Von Snapshots zu KI-Zitaten|Prüfe Firecrawl-Snapshots und strukturierte Daten. Ermittle Antworten, die der Seitentext belegt.
De capturas a citações de IA|Confira os dados estruturados nas capturas do Firecrawl e encontre respostas que a página fundamenta.
`)


profile('triage', `
選擇適合的工作流程。|目標、對象、現有資料|優先任務與驗收指標|先找出使用者在哪一步遇到困難。
Choose the right workflow.|Goal, audience, evidence|First task and success measure|Identify where people get stuck before choosing a method.
目的に合う手法を選びます。|目的・対象・資料|優先作業と評価指標|利用者がつまずく箇所を特定します。
적합한 작업을 선택하세요.|목표, 대상, 자료|우선 작업과 평가 지표|사용자가 막히는 단계를 먼저 찾으세요.
Elige el flujo adecuado.|Objetivo, público y datos|Prioridad y métrica|Localiza dónde se atasca el usuario.
Choisissez la bonne méthode.|Objectif, public et données|Priorité et indicateur|Identifiez l’étape où le lecteur bloque.
Wähle die passende Methode.|Ziel, Zielgruppe, Belege|Erste Aufgabe und Messgröße|Finde zuerst die Hürde für Nutzer.
Escolha o fluxo adequado.|Objetivo, público e dados|Prioridade e métrica|Localize onde o usuário encontra dificuldade.
`)
profile('audit', `
按頁面類型找出共通問題。|網址清單、檢索結果|受影響範例與優先順序|標明樣本數和未涵蓋範圍。
Find recurring issues by page type.|URL list and crawl data|Affected examples and priorities|Count sampled pages and list gaps in coverage.
ページ種別の共通課題を探します。|URL 一覧・クロール結果|影響例と優先順位|調査数と未調査範囲を示します。
페이지 유형별 공통 문제를 찾으세요.|URL 목록, 수집 결과|영향 사례와 우선순위|표본 수와 누락 범위를 표시하세요.
Busca fallos por tipo de página.|URL y rastreo|Casos y prioridades|Indica el tamaño de la muestra y las omisiones.
Repérez les erreurs par type de page.|URL et exploration|Exemples et priorités|Précisez la taille de l’échantillon et ses lacunes.
Finde Fehler nach Seitentyp.|URLs und Crawl-Daten|Beispiele und Prioritäten|Benenne Stichprobengröße und fehlende Bereiche.
Encontre falhas por tipo de página.|URLs e rastreamento|Exemplos e prioridades|Indique o tamanho da amostra e as lacunas.
`)
profile('page', `
核對搜尋摘要與頁面內容。|網址、原始碼、查詢詞|標題和摘要修改建議|比對頁面主標題、內部連結和預覽。
Check the search snippet against the page.|URL, source and query|Title and description edits|Compare headings, internal links and previews.
検索表示と本文を照合します。|URL・ソース・検索語|タイトルと説明文の修正案|見出し、内部リンク、プレビューを確認します。
검색 미리보기와 본문을 대조하세요.|URL, 소스, 검색어|제목과 설명 수정안|제목, 내부 링크와 미리보기를 확인하세요.
Compara el resultado con la página.|URL, código y consulta|Título y descripción revisados|Comprueba encabezados, enlaces y vista previa.
Comparez l’extrait au contenu.|URL, code et requête|Titre et description révisés|Vérifiez les titres, les liens et l’aperçu.
Prüfe Suchvorschau und Seiteninhalt.|URL, Quelltext, Suchbegriff|Titel- und Textvorschläge|Vergleiche Überschriften, interne Links und Vorschau.
Compare o trecho de busca com a página.|URL, código e consulta|Título e descrição revisados|Confira títulos, links internos e prévia.
`)
profile('technical', `
追查檢索與索引障礙。|範例網址、回應標頭、檢索記錄|重現步驟與修復檢查表|分開核對可索引性與實際收錄。
Trace crawl and indexing barriers.|URLs, headers and crawl logs|Reproduction steps and fixes|Check indexability and actual indexing separately.
クロールと登録の障害を調べます。|URL・ヘッダー・ログ|再現手順と対策|登録可能かと実際の登録状況を分けます。
크롤링과 색인 문제를 찾으세요.|URL, 헤더, 로그|재현 절차와 수정안|색인 가능 여부와 실제 색인을 구분하세요.
Detecta barreras de indexación.|URL, cabeceras y registros|Pasos y soluciones|Distingue indexabilidad de indexación real.
Cherchez les obstacles à l’indexation.|URL, en-têtes et journaux|Étapes et correctifs|Distinguez indexabilité et présence dans l’index.
Prüfe Crawling und Indexierung.|URLs, Header, Protokolle|Prüfschritte und Korrekturen|Prüfe Indexierbarkeit und Indexstatus getrennt.
Identifique barreiras de indexação.|URLs, cabeçalhos e logs|Etapas e correções|Separe a possibilidade de indexar da indexação real.
`)
profile('product', `
檢查商品與分類頁的購物資訊。|商品頁、庫存、規格|購物資訊缺口|交叉核對售價、可售狀態及變體網址。
Review shopping information on product and category pages.|Products, inventory, variants|Gaps in shopping information|Cross-check prices, availability and variant URLs.
商品と一覧ページを確認します。|商品・在庫・種類|購入情報の不足|価格、在庫、種類別 URL を照合します。
상품과 분류 페이지를 검토하세요.|상품, 재고, 옵션|쇼핑 정보 누락|가격, 재고와 옵션별 URL을 대조하세요.
Revisa fichas y categorías.|Productos, stock, variantes|Datos de compra ausentes|Compara precios, existencias y URL de variantes.
Vérifiez les fiches et catégories.|Produits, stocks, variantes|Données d’achat manquantes|Comparez prix, disponibilité et URL des variantes.
Prüfe Produkt- und Kategorieseiten.|Produkte, Bestand, Varianten|Fehlende Kaufdetails|Vergleiche Preis, Verfügbarkeit und Varianten-URLs.
Revise produtos e categorias.|Produtos, estoque, variantes|Informações de compra ausentes|Compare preços, estoque e URLs das variantes.
`)
profile('citation', `
核對 AI 回答引用的依據。|問題、原文、回答與來源|可引用段落與引用記錄|分開統計提及與網址引用，缺樣本時標為未測。
Check sources behind AI answers.|Question, page, answers and sources|Supporting excerpts and citation counts|Separate mentions from URL citations. Mark missing samples as unmeasured.
AI 回答の根拠を調べます。|質問・原文・回答・出典|根拠の抜粋と引用数|言及と URL 引用を分け、資料がなければ未測定にします。
AI 답변의 출처를 확인하세요.|질문, 본문, 답변, 출처|근거 문단과 인용 수|언급과 URL 인용을 구분하고 표본이 없으면 미측정으로 표시하세요.
Verifica las fuentes de la IA.|Pregunta, página, respuestas y fuentes|Extractos y citas|Separa menciones y citas de URL. Sin muestras, indica «sin medir».
Vérifiez les sources des réponses IA.|Question, page, réponses et sources|Extraits et nombre de citations|Séparez mentions et URL citées. Sans échantillon, indiquez « non mesuré ».
Prüfe die Quellen von KI-Antworten.|Frage, Seite, Antworten, Quellen|Belege und Zitatzahl|Trenne Erwähnungen und URL-Zitate. Ohne Stichprobe bleibt der Wert offen.
Confira as fontes das respostas de IA.|Pergunta, página, respostas e fontes|Trechos e citações|Separe menções e URLs citadas. Sem amostras, marque como não medido.
`)
profile('facts', `
逐項核實說法與來源。|原文、引文、日期|佐證表與待查項目|回到原始資料確認數字、日期與適用條件。
Verify each claim against its source.|Text, references and dates|Evidence and open questions|Check figures, dates and scope against original records.
記述と出典を照合します。|原文・資料・日付|根拠一覧と未確認事項|一次資料で数値、日付、適用条件を調べます。
주장과 출처를 대조하세요.|원문, 출처, 날짜|근거와 미확인 항목|원자료의 수치, 날짜와 범위를 확인하세요.
Contrasta cada afirmación.|Texto, fuentes y fechas|Pruebas y dudas|Verifica cifras, fechas y alcance en la fuente original.
Vérifiez chaque affirmation.|Texte, sources et dates|Preuves et questions|Contrôlez chiffres, dates et portée à la source.
Prüfe jede Aussage an der Quelle.|Text, Quellen, Datum|Belege und offene Fragen|Vergleiche Zahlen, Datum und Geltungsbereich.
Confira cada afirmação.|Texto, fontes e datas|Evidências e dúvidas|Verifique números, datas e escopo na fonte original.
`)
profile('brief', `
整理作者需要回答的問題。|主題、對象、查詢詞|內容要求與必要證據|為每節指定讀者問題和資料來源。
Define what the writer should cover.|Topic, audience and queries|Content brief and evidence needs|Pair each section with a reader question and a source.
執筆要件を整理します。|テーマ・読者・検索語|制作指示と必要な根拠|各節に読者の質問と出典を割り当てます。
집필 요구 사항을 정리하세요.|주제, 독자, 검색어|기획서와 필요한 근거|각 절에 독자 질문과 출처를 연결하세요.
Define qué debe cubrir el texto.|Tema, público y consultas|Encargo y fuentes necesarias|Asigna una pregunta y una fuente a cada sección.
Définissez les sujets à traiter.|Sujet, public et requêtes|Consignes et preuves requises|Associez une question et une source à chaque partie.
Lege die Inhalte fest.|Thema, Zielgruppe, Suchbegriffe|Briefing und Belegbedarf|Ordne jedem Abschnitt eine Frage und eine Quelle zu.
Defina o que o texto deve cobrir.|Tema, público e consultas|Briefing e fontes necessárias|Associe cada seção a uma pergunta e uma fonte.
`)
profile('intent', `
比對讀者需求與搜尋結果。|查詢、地區、結果樣本|搜尋意圖與內容缺口|記錄結果類型和進站後第一個可見答案。
Match search results to reader needs.|Query, region and result samples|Intent and content gaps|Record result types and the first answer visible on the page.
検索結果と読者の目的を照合します。|検索語・地域・結果例|意図と不足内容|結果の種類と最初に見える回答を記録します。
검색 결과와 독자의 요구를 비교하세요.|검색어, 지역, 결과 표본|의도와 콘텐츠 격차|결과 유형과 첫 화면의 답변을 기록하세요.
Compara resultados y necesidades.|Consulta, región y muestra|Intención y carencias|Anota los formatos y la primera respuesta visible.
Comparez résultats et besoins.|Requête, région et exemples|Intention et lacunes|Notez les formats et la première réponse visible.
Vergleiche Suchergebnisse und Bedarf.|Suchbegriff, Region, Beispiele|Suchintention und Lücken|Erfasse Ergebnistypen und die erste sichtbare Antwort.
Compare resultados e necessidades.|Consulta, região e amostra|Intenção e lacunas|Registre os formatos e a primeira resposta visível.
`)
profile('cluster', `
依搜尋意圖分組。|主題清單、搜尋結果|核心與支援頁面|檢查各組重複網址和內容分工。
Group related topics by intent.|Topics and search results|Core and supporting pages|Check overlapping URLs and each page’s role.
意図別にテーマを分類します。|テーマ一覧・検索結果|中心記事と関連記事|URL の重複と各記事の役割を確認します。
의도별로 주제를 묶으세요.|주제 목록, 검색 결과|중심 및 보조 페이지|URL 중복과 각 페이지의 역할을 확인하세요.
Agrupa temas por intención.|Temas y resultados|Páginas principales y de apoyo|Comprueba URL comunes y la función de cada página.
Regroupez les sujets par intention.|Sujets et résultats|Pages centrales et annexes|Vérifiez les URL communes et le rôle des pages.
Gruppiere Themen nach Suchintention.|Themen und Suchergebnisse|Haupt- und Unterseiten|Prüfe gemeinsame URLs und den Zweck jeder Seite.
Agrupe temas por intenção.|Temas e resultados|Páginas principais e de apoio|Confira URLs em comum e a função de cada página.
`)
profile('strategy', `
依效益與證據安排工作。|目標、既有內容、限制|優先順序與指標|為每項工作指定頁面和複查日期。
Prioritize work by impact and evidence.|Goals, existing content, constraints|Priorities and measures|Assign a page and review date to each task.
効果と根拠で優先順を決めます。|目標・既存記事・制約|優先順位と指標|各作業に対象ページと見直し日を設定します。
효과와 근거에 따라 우선순위를 정하세요.|목표, 콘텐츠, 제약|우선순위와 지표|각 작업에 페이지와 검토일을 지정하세요.
Prioriza por impacto y evidencia.|Objetivos, contenido y límites|Prioridades y métricas|Asigna una página y fecha de revisión por tarea.
Priorisez selon l’impact et les preuves.|Objectifs, contenus et contraintes|Priorités et indicateurs|Associez une page et une date de suivi à chaque tâche.
Priorisiere nach Wirkung und Belegen.|Ziele, Inhalte, Grenzen|Prioritäten und Kennzahlen|Lege pro Aufgabe eine Seite und einen Prüftermin fest.
Priorize por impacto e evidência.|Metas, conteúdo e limites|Prioridades e métricas|Atribua uma página e uma data de revisão por tarefa.
`)
profile('architecture', `
整理頁面層級與覆蓋範圍。|網址清單、分類、連結|架構圖與遺漏頁面|標明現有路徑及建議路徑，查找孤立頁。
Map hierarchy and coverage.|URLs, categories and links|Site map and missing pages|Label current and proposed paths. Check for orphan pages.
ページの階層を整理します。|URL・分類・リンク|構成図と不足ページ|現行と候補のパスを分け、孤立ページを探します。
페이지 계층과 범위를 정리하세요.|URL, 분류, 링크|구조도와 누락 페이지|기존 경로와 제안을 구분하고 고립 페이지를 찾으세요.
Traza la jerarquía del sitio.|URL, categorías y enlaces|Mapa y páginas omitidas|Distingue rutas actuales y propuestas. Busca páginas huérfanas.
Cartographiez la hiérarchie.|URL, catégories et liens|Plan et pages manquantes|Séparez les chemins actuels et proposés. Repérez les pages orphelines.
Erfasse die Seitenhierarchie.|URLs, Kategorien, Links|Struktur und fehlende Seiten|Trenne bestehende und geplante Pfade. Suche verwaiste Seiten.
Mapeie a hierarquia do site.|URLs, categorias e links|Mapa e páginas ausentes|Separe caminhos atuais e propostos. Busque páginas órfãs.
`)
profile('markup', `
以可見內容驗證標記。|頁面原文、類型、現有標記|欄位差異與修改稿|區分語法、顯示資格與實際呈現。
Check markup against visible facts.|Text, page type and existing markup|Field differences and draft fixes|Check syntax, eligibility and actual display separately.
表示内容とマークアップを照合します。|本文・ページ種別・現行コード|項目差分と修正案|構文、表示資格、実際の表示を区別します。
표시 내용과 마크업을 대조하세요.|본문, 페이지 유형, 기존 코드|필드 차이와 수정안|구문, 표시 자격과 실제 노출을 구분하세요.
Compara el marcado con hechos visibles.|Texto, tipo y marcado actual|Diferencias y correcciones|Separa sintaxis, elegibilidad y aparición real.
Vérifiez le balisage des faits visibles.|Texte, type et balisage|Écarts et corrections|Distinguez syntaxe, éligibilité et affichage réel.
Vergleiche Markup und sichtbare Inhalte.|Text, Seitentyp, Markup|Feldabweichungen und Korrekturen|Trenne Syntax, Eignung und tatsächliche Anzeige.
Compare a marcação com os dados visíveis.|Texto, tipo e marcação|Diferenças e correções|Separe sintaxe, elegibilidade e exibição real.
`)

profile('images', `
查找圖片顯示問題。|原圖、HTML|替代文字與尺寸建議|區分裝飾圖和資訊圖。
Check image rendering.|Images and HTML|Alt text and sizing advice|Distinguish decorative and informative images.
画像表示を確認します。|原画と HTML|代替文と寸法案|装飾と情報画像を分けます。
이미지 표시를 검토하세요.|원본과 HTML|대체 텍스트와 크기|장식용과 정보용을 구분하세요.
Revisa las imágenes.|Imágenes y HTML|Texto alternativo y tamaños|Distingue entre decoración e información.
Vérifiez les images.|Images et HTML|Alternatives et tailles|Distinguez décoration et information.
Prüfe die Bilddarstellung.|Bilder und HTML|Alternativtexte und Maße|Trenne dekorative und informative Bilder.
Revise as imagens.|Imagens e HTML|Texto alternativo e tamanho|Separe decoração e informação.
`)
profile('links', `
追查外部連結來源。|來源網域、目標頁|有效連結與候選清單|核實錨點文字與連結狀態。
Trace incoming links.|Referring domains and targets|Live links and prospects|Verify anchor text and link status.
被リンク元を調べます。|参照元と対象 URL|有効リンクと候補|アンカーとリンク状態を確認します。
백링크를 추적하세요.|참조 도메인, 대상|유효 링크와 후보|앵커 문구와 상태를 확인하세요.
Rastrea los enlaces entrantes.|Dominios y destinos|Enlaces y oportunidades|Verifica el texto ancla y el estado.
Analysez les liens entrants.|Domaines et cibles|Liens actifs et pistes|Vérifiez l’ancre et l’état du lien.
Prüfe eingehende Links.|Domains und Zielseiten|Aktive Links und Chancen|Prüfe Ankertext und Linkstatus.
Rastreie backlinks.|Domínios e destinos|Links ativos e candidatos|Confira texto âncora e status.
`)
profile('analytics', `
比較來源與流量趨勢。|日期、地區、管道報表|流量分布與變化|統一日期、篩選條件和計量單位。
Compare traffic sources and trends.|Dates, market, channel report|Traffic mix and changes|Align periods, filters and units.
流入元と推移を比較します。|期間・地域・流入元|流入構成と変化|期間、条件、単位を揃えます。
유입 경로와 추세를 비교하세요.|기간, 시장, 채널 보고서|유입 구성과 변화|기간, 필터, 단위를 맞추세요.
Compara fuentes y tendencias.|Fechas, mercado y canales|Distribución y cambios|Iguala periodos, filtros y unidades.
Comparez les sources de trafic.|Dates, marché et canaux|Répartition et évolution|Alignez périodes, filtres et unités.
Vergleiche Traffic-Quellen.|Zeitraum, Markt, Kanäle|Anteile und Trends|Gleiche Zeiträume, Filter und Einheiten ab.
Compare fontes e tendências.|Datas, mercado e canais|Distribuição e mudanças|Alinhe períodos, filtros e unidades.
`)
profile('change', `
比對兩期資料。|同一對象的兩份快照|差異清單與原值|核對時間與比較範圍。
Compare two snapshots.|Dated records for the same item|Differences and previous values|Match dates and coverage before comparing.
2 時点を比較します。|同じ対象の記録 2 件|差分と変更前の値|日時と対象範囲を照合します。
두 시점을 비교하세요.|동일 대상의 기록 2개|변화와 이전 값|날짜와 비교 범위를 맞추세요.
Compara dos capturas.|Dos registros fechados|Diferencias y valores anteriores|Comprueba fecha y alcance.
Comparez deux relevés.|Deux versions datées|Écarts et valeurs initiales|Vérifiez la date et le périmètre.
Vergleiche zwei Stände.|Zwei datierte Datenstände|Änderungen und alte Werte|Prüfe Zeitpunkt und Umfang.
Compare duas capturas.|Dois registros datados|Diferenças e valores anteriores|Confira período e escopo.
`)
profile('comparison', `
比較可驗證的差異。|雙方資料、日期、市場|比較表與適用情境|逐項列出來源，不推測營收。
Compare verifiable differences.|Both sources, dates and market|Comparison table and use cases|Cite each claim. Avoid inferring revenue.
裏付けのある違いを比べます。|双方の資料・日付・市場|比較表と用途|出典を添え、売上は推定しません。
검증 가능한 차이를 비교하세요.|양측 자료, 날짜, 시장|비교표와 활용 사례|출처를 적고 매출은 추정하지 마세요.
Compara diferencias verificables.|Fuentes, fechas y mercado|Tabla y casos de uso|Cita cada dato sin inferir ingresos.
Comparez les écarts vérifiables.|Sources, dates et marché|Tableau et usages|Citez les sources sans déduire le revenu.
Vergleiche belegbare Unterschiede.|Quellen, Datum, Markt|Vergleich und Einsatzfälle|Belege Aussagen ohne Umsatzschätzung.
Compare diferenças verificáveis.|Fontes, datas e mercado|Tabela e usos|Cite cada dado sem inferir receita.
`)
profile('template', `
評估批次建頁價值。|資料欄位與頁面範例|範本和合併條件|先抽查每頁獨有資訊。
Assess bulk page creation.|Data fields and sample pages|Template and merge rules|Sample each page type for unique value.
一括生成の価値を評価します。|項目・ページ例|テンプレートと統合条件|各種類の独自情報を確認します。
대량 생성 가치를 평가하세요.|필드, 예시 페이지|템플릿과 통합 기준|유형별 고유 정보를 확인하세요.
Evalúa la creación en serie.|Campos y páginas de muestra|Plantilla y reglas de fusión|Busca contenido único en cada tipo.
Évaluez les pages en série.|Champs et exemples|Modèle et règles de fusion|Vérifiez l’apport propre à chaque type.
Prüfe den Nutzen von Seitenserien.|Datenfelder und Beispiele|Vorlage und Regeln zur Bündelung|Prüfe den Mehrwert pro Seitentyp.
Avalie a produção em série.|Campos e páginas de exemplo|Modelo e critérios de união|Confira o valor exclusivo por tipo.
`)
profile('locale', `
核對語系版本。|各語系網址與原文|遺漏版本與標記錯誤|檢查雙向連結和更新時間。
Compare language versions.|Localized URLs and source text|Missing versions and tag errors|Verify reciprocal links and update dates.
言語別ページを比較します。|各言語の URL と原文|欠落とタグの誤り|相互リンクと更新日を確認します。
언어별 페이지를 비교하세요.|버전별 URL과 원문|누락 버전과 태그 오류|상호 링크와 수정일을 확인하세요.
Compara versiones por idioma.|URL y originales|Versiones ausentes y errores|Revisa enlaces recíprocos y fechas.
Comparez les versions locales.|URL et originaux|Versions manquantes et erreurs|Vérifiez réciprocité et dates.
Vergleiche Sprachversionen.|Sprach-URLs und Original|Fehlende Versionen und Tagfehler|Prüfe Rückverweise und Aktualität.
Compare versões por idioma.|URLs e originais|Versões ausentes e erros|Confira links recíprocos e datas.
`)
profile('local', `
核對商家公開資料。|商家頁與目錄|缺漏和刊登建議|確認名稱、地點和類別一致。
Check public business listings.|Business page and directories|Gaps and listing suggestions|Match name, location and category.
店舗情報を照合します。|店舗ページと掲載先|不足と掲載案|名称、所在地、業種を確認します。
업체 정보를 확인하세요.|업체 페이지와 목록|누락 및 등록 제안|이름, 위치, 분류를 대조하세요.
Revisa fichas comerciales.|Negocio y directorios|Omisiones y sugerencias|Comprueba nombre, lugar y categoría.
Vérifiez les fiches publiques.|Site et annuaires|Lacunes et suggestions|Comparez nom, lieu et catégorie.
Prüfe Firmeneinträge.|Firmenseite und Verzeichnisse|Lücken und Vorschläge|Vergleiche Name, Ort und Kategorie.
Confira cadastros públicos.|Página e diretórios|Lacunas e sugestões|Compare nome, local e categoria.
`)
profile('maps', `
比較各地點能見度。|地圖網格與評論|排名分布與評價主題|固定搜尋詞和取樣範圍。
Compare local visibility.|Map grid and reviews|Ranking spread and review themes|Keep the same query and grid.
地域別の露出を比べます。|地図グリッドと口コミ|順位分布と評判|検索語と範囲を固定します。
지역별 노출을 비교하세요.|지도 격자와 리뷰|순위 분포와 리뷰 주제|검색어와 범위를 고정하세요.
Compara visibilidad local.|Cuadrícula y reseñas|Posiciones y opiniones|Mantén consulta y área.
Comparez la visibilité locale.|Grille et avis|Positions et thèmes|Gardez la même requête et la même zone.
Vergleiche lokale Sichtbarkeit.|Kartenraster und Rezensionen|Positionen und Themen|Nutze dieselbe Suche und dasselbe Raster.
Compare a visibilidade local.|Grade e avaliações|Posições e temas|Mantenha consulta e área.
`)
profile('journey', `
找出操作流程的阻礙。|頁面、目標、操作記錄|卡住的步驟與修正方法|記錄裝置和實際點擊路徑。
Find navigation barriers.|Page, goal and session evidence|Blocked steps and fixes|Record the device and actual clicks.
操作の障害を探します。|ページ・目標・操作記録|問題の手順と修正案|端末とクリック経路を記録します。
탐색 장애를 찾으세요.|페이지, 목표, 사용 기록|막힌 단계와 해결책|기기와 실제 클릭 경로를 기록하세요.
Detecta obstáculos de navegación.|Página, objetivo y recorrido|Pasos bloqueados y soluciones|Anota dispositivo y clics reales.
Repérez les obstacles de navigation.|Page, objectif et parcours|Blocages et solutions|Notez l’appareil et les clics réels.
Finde Navigationshürden.|Seite, Ziel, Sitzungsdaten|Blockierte Schritte und Lösungen|Dokumentiere Gerät und Klickpfad.
Identifique barreiras de navegação.|Página, objetivo e percurso|Bloqueios e soluções|Registre dispositivo e cliques reais.
`)
profile('speed', `
比較頁面載入效能。|網址樣本與測試報表|慢速頁面與改善順序|區分實驗室和真實使用者資料。
Compare page load performance.|Sample URLs and test reports|Slow pages and priorities|Separate lab and field measurements.
ページ速度を比較します。|URL 例と計測結果|遅いページと優先順位|実験値と実測値を分けます。
로딩 성능을 비교하세요.|URL 표본, 측정 자료|느린 페이지와 우선순위|실험실과 실제 사용 데이터를 구분하세요.
Compara tiempos de carga.|URL y pruebas|Páginas lentas y prioridades|Separa laboratorio y datos reales.
Comparez les temps de chargement.|URL et tests|Pages lentes et priorités|Séparez laboratoire et terrain.
Vergleiche Ladezeiten.|URLs und Messberichte|Langsame Seiten und Prioritäten|Trenne Labor- und Felddaten.
Compare o carregamento.|URLs e testes|Páginas lentas e prioridades|Separe laboratório e campo.
`)
profile('visual', `
規劃構圖與輸出尺寸。|授權圖片、用途、比例|拍攝或製圖簡報|保留真實細節，製作前核對使用權。
Plan composition and sizes.|Licensed images, use and ratios|Visual production brief|Preserve factual details and verify rights before production.
構図と寸法を決めます。|許諾画像・用途・比率|制作指示書|実物の特徴を保ち権利を確認します。
구도와 크기를 계획하세요.|허가 이미지, 용도, 비율|제작 기획서|실제 특징과 사용권을 확인하세요.
Planifica encuadre y tamaño.|Imágenes autorizadas y formatos|Guía de producción|Respeta los detalles y verifica derechos.
Préparez cadrage et tailles.|Images autorisées et formats|Brief de production|Préservez les détails et vérifiez les droits.
Plane Bildaufbau und Größen.|Freigegebene Bilder und Formate|Produktionsbriefing|Erhalte Details und prüfe Nutzungsrechte.
Planeje composição e tamanhos.|Imagens autorizadas e formatos|Briefing de produção|Preserve detalhes e confira direitos.
`)
profile('keywords', `
篩選值得追蹤的查詢。|關鍵字、地區、期間|機會排序與目標頁|核對搜尋量、難度和意圖。
Find promising queries.|Keywords, region and dates|Priorities and target pages|Compare volume, difficulty and intent.
有望な検索語を探します。|検索語・地域・期間|優先順と対象ページ|検索量、難易度、意図を比べます。
유망 검색어를 찾으세요.|키워드, 지역, 기간|우선순위와 대상 페이지|검색량, 난이도, 의도를 비교하세요.
Busca consultas prometedoras.|Términos, región y fechas|Prioridades y páginas|Compara volumen, dificultad e intención.
Repérez les requêtes porteuses.|Mots-clés, région et dates|Priorités et pages cibles|Comparez volume, difficulté et intention.
Finde lohnende Suchbegriffe.|Keywords, Region, Zeitraum|Prioritäten und Zielseiten|Vergleiche Suchvolumen, Schwierigkeit und Absicht.
Encontre consultas promissoras.|Termos, região e datas|Prioridades e páginas|Compare volume, dificuldade e intenção.
`)
profile('funnel', `
追蹤搜尋後的行為。|入口與事件記錄|事件順序與流失點|統一事件定義和工作階段。
Trace visits after search.|Entry pages and event records|Event sequence and drop-offs|Align event definitions and session scope.
検索後の行動を追います。|入口とイベント記録|行動順と離脱箇所|イベント定義とセッションを揃えます。
검색 후 행동을 추적하세요.|진입 페이지와 이벤트|행동 순서와 이탈 지점|이벤트와 세션 정의를 맞추세요.
Sigue las visitas tras la búsqueda.|Entradas y eventos|Secuencia y abandonos|Alinea eventos y sesiones.
Suivez le parcours après recherche.|Entrées et événements|Étapes et abandons|Harmonisez événements et sessions.
Verfolge Besuche nach der Suche.|Einstiege und Ereignisse|Ablauf und Ausstiege|Gleiche Ereignisse und Sitzungen ab.
Acompanhe visitas após a busca.|Entradas e eventos|Sequência e abandonos|Alinhe eventos e sessões.
`)

profile('draft', `
依問題撰寫初稿。|讀者問題、資料來源|文章草稿|逐項查核具體聲明。
Draft an answer for readers.|Question and sources|Article draft|Verify each concrete claim.
読者の問いに答えます。|質問と出典|記事草稿|具体的な主張を検証します。
독자의 질문에 답하세요.|질문과 출처|글 초안|개별 주장을 검증하세요.
Responde al lector.|Pregunta y fuentes|Borrador|Verifica las afirmaciones.
Répondez au lecteur.|Question et sources|Brouillon|Vérifiez chaque affirmation.
Beantworte die Leserfrage.|Frage und Quellen|Artikelentwurf|Belege konkrete Aussagen.
Responda ao leitor.|Pergunta e fontes|Rascunho|Confira cada afirmação.
`)
profile('rewrite', `
更新過時段落。|原文、新資料|修改前後對照|保留有效連結與原意。
Refresh outdated passages.|Original and new evidence|Before and after excerpts|Preserve meaning and working links.
古い段落を更新します。|原文と新資料|新旧対照|意味と有効なリンクを保ちます。
오래된 문단을 갱신하세요.|원문과 새 자료|전후 비교|의미와 유효한 링크를 유지하세요.
Actualiza párrafos obsoletos.|Original y datos nuevos|Antes y después|Conserva el sentido y los enlaces válidos.
Actualisez les passages datés.|Original et données récentes|Avant et après|Gardez le sens et les liens valides.
Aktualisiere veraltete Absätze.|Original und neue Daten|Textvergleich|Erhalte Sinn und gültige Links.
Atualize trechos antigos.|Original e novos dados|Antes e depois|Preserve o sentido e os links válidos.
`)
profile('review', `
依讀者需求審閱原文。|文稿、問題、來源|優先修訂段落|指出原句與證據缺口。
Review the text against reader needs.|Draft, questions and sources|Priority edits|Quote the original and flag missing evidence.
読者の視点で校閲します。|原稿・質問・出典|優先修正箇所|原文を引用し根拠の不足を示します。
독자의 관점에서 검토하세요.|원고, 질문, 출처|우선 수정안|원문과 근거 부족을 표시하세요.
Revisa el texto para el lector.|Texto, preguntas y fuentes|Cambios prioritarios|Cita el original y señala lagunas.
Relisez selon les besoins du lecteur.|Texte, questions et sources|Révisions prioritaires|Citez l’original et les preuves manquantes.
Prüfe den Text aus Lesersicht.|Entwurf, Fragen, Quellen|Wichtige Änderungen|Zitiere den Text und nenne fehlende Belege.
Revise pensando no leitor.|Texto, perguntas e fontes|Ajustes prioritários|Cite o original e as lacunas.
`)
profile('outline', `
將問題拆成可執行的步驟。|主題、需求、範圍|分段架構與重點|確認每一部分都有明確用途。
Break a question into useful steps.|Topic, user needs and scope|Outline and key points|Give each part a distinct purpose.
問いを手順に分けます。|主題・要望・範囲|構成と要点|各部分の目的を明確にします。
질문을 단계별로 나누세요.|주제, 요구, 범위|개요와 요점|각 부분의 목적을 명확히 하세요.
Divide la pregunta en pasos.|Tema, necesidades y alcance|Esquema y puntos clave|Define una función por sección.
Décomposez la question.|Sujet, besoins et portée|Plan et points clés|Attribuez un rôle à chaque partie.
Gliedere die Frage in Schritte.|Thema, Bedarf, Umfang|Aufbau und Kernpunkte|Kläre den Zweck jedes Teils.
Divida a pergunta em etapas.|Tema, necessidades e escopo|Estrutura e pontos-chave|Defina a função de cada parte.
`)
profile('calendar', `
安排撰稿與複查日期。|選題、產能、期限|編輯時程|預留審稿時間。
Schedule writing and updates.|Topics, capacity and deadlines|Editorial schedule|Allow time for review.
執筆と更新日を決めます。|テーマ・人員・期限|編集日程|校閲時間を確保します。
집필과 갱신 일정을 짜세요.|주제, 인력, 기한|편집 일정표|검토 시간을 확보하세요.
Planifica redacción y revisiones.|Temas, recursos y plazos|Calendario|Reserva tiempo para revisar.
Planifiez rédaction et mises à jour.|Sujets, moyens et échéances|Calendrier|Prévoyez la relecture.
Plane Texte und Updates.|Themen, Kapazität, Fristen|Redaktionsplan|Plane Korrekturzeit ein.
Planeje textos e revisões.|Temas, recursos e prazos|Calendário|Reserve tempo para revisar.
`)
profile('conflict', `
找出共用或遺漏的搜尋詞。|查詢與網址對照表|重疊詞與缺口|先確認搜尋意圖再合併內容。
Find shared and missing queries.|Query-to-URL mapping|Overlap and gaps|Confirm intent before merging content.
語句の重複と不足を探します。|検索語と URL|重複と不足|統合前に意図を確認します。
중복 및 누락 검색어를 찾으세요.|검색어와 URL|중복과 격차|통합 전에 의도를 확인하세요.
Detecta términos comunes y ausentes.|Consultas y URL|Cruces y brechas|Verifica la intención antes de fusionar.
Repérez les requêtes communes ou absentes.|Requêtes et URL|Doublons et lacunes|Vérifiez l’intention avant de fusionner.
Finde gemeinsame und fehlende Begriffe.|Anfragen und URLs|Überschneidungen und Lücken|Prüfe vor dem Zusammenlegen die Suchabsicht.
Ache termos comuns e ausentes.|Consultas e URLs|Sobreposições e lacunas|Confirme a intenção antes de unir.
`)
profile('decline', `
找出流量下滑的頁面。|兩期可比報表|受影響網址與假設|分開檢查曝光、排名和點閱率。
Locate pages losing traffic.|Two comparable reports|Affected URLs and hypotheses|Separate impression, ranking and CTR changes.
流入減少ページを探します。|比較可能な 2 期間|対象 URL と仮説|表示回数、順位、CTR を分けます。
유입이 줄어든 페이지를 찾으세요.|비교 가능한 두 보고서|영향 URL과 가설|노출, 순위와 CTR을 따로 확인하세요.
Detecta páginas en descenso.|Dos periodos comparables|URL e hipótesis|Separa cambios de impresiones, posición y CTR.
Repérez les pages en recul.|Deux périodes comparables|URL et hypothèses|Distinguez impressions, position et CTR.
Finde Seiten mit Traffic-Verlust.|Zwei vergleichbare Zeiträume|URLs und Hypothesen|Prüfe Impressionen, Position und CTR getrennt.
Localize páginas em queda.|Dois períodos comparáveis|URLs e hipóteses|Separe impressões, posição e CTR.
`)
profile('community', `
整理近 30 天讀者討論。|附日期的公開討論|反覆出現的問題|標記來源與討論日期。
Review the last 30 days of discussion.|Dated public discussions|Recurring questions|Keep source and date for each theme.
直近 30 日の議論を整理します。|日付入りの公開投稿|頻出する質問|出典と日付を添えます。
최근 30일의 토론을 정리하세요.|날짜가 있는 공개 게시물|반복 질문|출처와 날짜를 남기세요.
Revisa los últimos 30 días.|Debates públicos fechados|Preguntas frecuentes|Anota fuente y fecha.
Étudiez les 30 derniers jours.|Échanges publics datés|Questions fréquentes|Notez source et date.
Prüfe die letzten 30 Tage.|Datierte öffentliche Beiträge|Häufige Fragen|Gib Quelle und Datum an.
Revise os últimos 30 dias.|Debates públicos datados|Perguntas recorrentes|Registre fonte e data.
`)
profile('voice', `
歸納一致的表達方式。|受眾、核准範例|語氣與用詞建議|每條建議附上例句。
Identify consistent language.|Audience and approved samples|Tone and wording guide|Show an example for every recommendation.
表現の傾向を整理します。|対象・承認例|語調と用語の指針|提案ごとに例文を添えます。
표현의 공통점을 찾으세요.|독자, 승인된 예시|어조와 어휘 지침|제안마다 예문을 붙이세요.
Define un lenguaje coherente.|Público y ejemplos aprobados|Guía de tono y vocabulario|Ilustra cada consejo.
Définissez un langage cohérent.|Public et exemples validés|Ton et vocabulaire|Illustrez chaque conseil.
Ermittle typische Formulierungen.|Zielgruppe und freigegebene Beispiele|Ton und Wortwahl|Zeige je Empfehlung ein Beispiel.
Defina uma linguagem coerente.|Público e exemplos aprovados|Guia de tom e vocabulário|Ilustre cada recomendação.
`)
profile('repurpose', `
依通路改編文章。|原文與目標平台|貼文、郵件或腳本草稿|保留原始事實與限制。
Adapt content for another channel.|Article and target channel|Post, email or script draft|Keep claims and limitations intact.
媒体に合わせて再構成します。|記事と媒体|投稿・メール・台本案|事実と条件を保ちます。
채널에 맞게 바꾸세요.|원문과 채널|게시물, 이메일 또는 대본|사실과 조건을 유지하세요.
Adapta el texto a otro canal.|Artículo y canal|Publicación, correo o guion|Mantén hechos y límites.
Adaptez le texte au canal.|Article et canal|Publication, courriel ou script|Gardez faits et réserves.
Passe den Text an den Kanal an.|Artikel und Zielkanal|Beitrag, E-Mail oder Skript|Bewahre Fakten und Einschränkungen.
Adapte o texto ao canal.|Artigo e canal|Post, e-mail ou roteiro|Preserve fatos e limites.
`)
profile('translate', `
翻譯全文並保留結構。|原文與目標語言|各語言草稿|核對數字、連結和媒體。
Translate the full article.|Source and target languages|Translated drafts|Check structure, numbers, links and media.
記事全体を翻訳します。|原文と対象言語|翻訳原稿|構成、数値、リンク、画像を確認します。
전체 글을 번역하세요.|원문과 대상 언어|번역 초안|구조, 수치, 링크와 미디어를 확인하세요.
Traduce el artículo completo.|Original e idiomas|Traducciones|Verifica estructura, cifras, enlaces y medios.
Traduisez l’article entier.|Original et langues|Traductions|Vérifiez structure, chiffres, liens et médias.
Übersetze den ganzen Artikel.|Vorlage und Zielsprachen|Übersetzungen|Prüfe Gliederung, Zahlen, Links und Medien.
Traduza o artigo inteiro.|Original e idiomas|Traduções|Confira estrutura, números, links e mídia.
`)
profile('localize', `
調整市場用語和例子。|譯文、地區、讀者|在地化草稿|確認單位和當地事實。
Adapt language and examples.|Translation, locale, audience|Localized draft|Verify units and local facts.
表現と例を現地化します。|訳文・地域・読者|現地版原稿|単位と地域情報を確認します。
표현과 예시를 현지화하세요.|번역문, 지역, 독자|현지화 초안|단위와 현지 사실을 확인하세요.
Adapta lenguaje y ejemplos.|Traducción, región y público|Versión local|Verifica unidades y datos locales.
Adaptez les mots et exemples.|Traduction, région et public|Version locale|Vérifiez unités et données locales.
Passe Sprache und Beispiele an.|Übersetzung, Region, Zielgruppe|Lokale Fassung|Prüfe Einheiten und lokale Angaben.
Adapte linguagem e exemplos.|Tradução, região e público|Versão local|Confira unidades e dados locais.
`)
profile('audio', `
規劃朗讀或對談。|定稿與時長|分段音訊腳本|核對發音，合成前確認費用。
Plan narration or dialogue.|Final text and duration|Audio script by section|Check pronunciation and approve costs before synthesis.
朗読や対話を設計します。|決定稿と尺|音声台本|読み方と合成費用を確認します。
낭독이나 대화를 기획하세요.|최종 원고와 길이|오디오 대본|발음과 합성 비용을 확인하세요.
Planifica narración o diálogo.|Texto final y duración|Guion de audio|Revisa pronunciación y costes antes de generar.
Préparez une lecture ou un dialogue.|Texte final et durée|Script audio|Vérifiez prononciation et coût avant synthèse.
Plane Lesung oder Dialog.|Endfassung und Dauer|Audioskript|Prüfe Aussprache und Kosten vor der Synthese.
Planeje narração ou diálogo.|Texto final e duração|Roteiro de áudio|Confira pronúncia e custos antes da síntese.
`)
profile('chart', `
將文章數據轉為圖表。|有來源的數據|無障礙圖表|驗證座標軸、單位和說明。
Visualize article data.|Sourced values|Accessible chart|Verify axes, units and text alternatives.
記事の数値を図示します。|出典付きデータ|読み上げ対応の図|軸、単位、代替文を確認します。
글의 데이터를 시각화하세요.|출처가 있는 값|접근성 차트|축, 단위, 대체 텍스트를 확인하세요.
Visualiza los datos del artículo.|Cifras con fuente|Gráfico accesible|Verifica ejes, unidades y texto alternativo.
Illustrez les données de l’article.|Chiffres sourcés|Graphique accessible|Vérifiez axes, unités et texte alternatif.
Visualisiere Artikeldaten.|Belegte Zahlen|Barrierefreies Diagramm|Prüfe Achsen, Einheiten und Alternativtext.
Visualize os dados do artigo.|Valores com fonte|Gráfico acessível|Confira eixos, unidades e texto alternativo.
`)
profile('media', `
規劃各管道的投放目的與時程。|受眾、預算上限、目標|投放組合與評估時間表|逐日加總支出並檢查各階段的衡量方式。
Plan the role and timing of each channel.|Audience, budget cap and goal|Media mix and review schedule|Add up daily spend and check how each stage will be measured.
媒体ごとの役割と配信時期を決めます。|対象者、予算上限、目標|媒体構成と評価日程|日別の総額と各段階の評価方法を確認します。
매체별 역할과 집행 시기를 계획합니다.|대상, 예산 한도, 목표|매체 구성과 검토 일정|일별 비용을 합산하고 단계별 측정 방법을 확인하세요.
Planifica la función de cada canal.|Público, límite de gasto y objetivo|Canales y calendario de revisión|Suma el gasto diario y define cómo medir cada etapa.
Planifiez le rôle de chaque canal.|Audience, plafond et objectif|Canaux et calendrier de suivi|Additionnez les dépenses par jour et précisez les indicateurs par étape.
Plane Aufgaben und Laufzeit je Kanal.|Zielgruppe, Budgetgrenze und Ziel|Mediamix und Prüftermine|Addiere die Tagesausgaben und prüfe die Messgrößen je Phase.
Planeje o papel e o período de cada canal.|Público, limite de gastos e meta|Canais e calendário de revisão|Some os gastos diários e confira os indicadores de cada etapa.
`)
profile('creative', `
為同一商品撰寫不同訴求的廣告草稿。|商品資料、版位、到達頁|標題、內文與行動呼籲|逐一核對承諾、字數限制和到達頁。
Draft distinct angles for one offer.|Offer, placement and landing page|Headlines, copy and calls to action|Check each claim, character limit and destination.
同じ商品を別の切り口で訴求します。|商品情報、掲載枠、遷移先|見出し、本文、行動喚起|表現の根拠、文字数、遷移先を確認します。
한 상품을 여러 관점으로 소개합니다.|상품, 게재 위치, 방문 페이지|제목, 본문, 행동 유도 문구|주장의 근거와 글자 수, 연결 페이지를 확인하세요.
Redacta varios enfoques para una oferta.|Oferta, ubicación y página de destino|Titulares, textos y llamadas a la acción|Revisa promesas, longitud y destino de cada variante.
Déclinez une offre sous plusieurs angles.|Offre, emplacement et page de destination|Titres, textes et appels à l’action|Vérifiez les promesses, la longueur et les liens.
Entwirf verschiedene Ansätze für ein Angebot.|Angebot, Platzierung und Zielseite|Titel, Texte und Handlungsaufrufe|Prüfe Aussagen, Zeichenlimits und Zielseiten.
Explore abordagens para a mesma oferta.|Oferta, veiculação e página de destino|Títulos, textos e chamadas para ação|Confira as promessas, os limites de caracteres e os links.
`)
profile('returns', `
估算每次轉換成本與損益平衡點。|支出、轉換、營收、毛利率|公式、假設與試算|確認幣別和毛利口徑。分母為零時不計算。
Estimate acquisition costs and break-even targets.|Spend, conversions, revenue and margin|Formulas, assumptions and estimates|Check currency and margin definitions. Leave zero-denominator ratios undefined.
獲得単価と損益分岐点を試算します。|費用、獲得数、売上、粗利率|計算式、前提、試算|通貨と利益率の定義を確認し、分母がゼロの比率は計算しません。
획득 비용과 손익분기점을 추정합니다.|비용, 전환, 매출, 이익률|계산식, 가정과 추정치|통화와 이익률 기준을 확인하고 분모가 0이면 계산하지 마세요.
Estima el coste de adquisición y el umbral de rentabilidad.|Gasto, conversiones, ingresos y margen|Fórmulas, supuestos y estimaciones|Revisa moneda y margen. Omite cocientes con divisor cero.
Estimez le coût d’acquisition et le seuil de rentabilité.|Dépenses, conversions, revenus et marge|Formules, hypothèses et estimations|Vérifiez la devise et la marge. Écartez les divisions par zéro.
Schätze Akquisekosten und Gewinnschwelle.|Ausgaben, Conversions, Umsatz und Marge|Formeln, Annahmen und Schätzwerte|Prüfe Währung und Marge. Lass Quotienten mit Nenner null offen.
Estime o custo de aquisição e o ponto de equilíbrio.|Gastos, conversões, receita e margem|Fórmulas, premissas e estimativas|Confira a moeda e a margem. Omita divisões por zero.
`)
profile('channel', `
按受眾與版位找出投放差異。|平台匯出、目標與期間|花費、成效與異常項目|核對轉換事件、歸因期間和樣本量。
Compare audience and placement performance.|Platform export, goal and dates|Spend, results and anomalies|Check the conversion event, attribution window and sample sizes.
配信先と掲載枠ごとに実績を比較します。|媒体レポート、目標、期間|費用、成果、異常値|成果イベント、計測期間、標本数を確認します。
대상과 게재 위치별 실적을 비교합니다.|플랫폼 보고서, 목표와 기간|지출, 성과와 이상 징후|전환 이벤트, 기여 기간, 표본 크기를 확인하세요.
Compara resultados por público y ubicación.|Informe de plataforma, objetivo y fechas|Gasto, resultados y anomalías|Comprueba el evento, la ventana de atribución y el tamaño de la muestra.
Comparez les audiences et les emplacements.|Export de la plateforme, objectif et dates|Dépenses, résultats et anomalies|Vérifiez la conversion, la fenêtre d’attribution et les effectifs.
Vergleiche Zielgruppen und Platzierungen.|Plattformexport, Ziel und Zeitraum|Kosten, Ergebnisse und Auffälligkeiten|Prüfe Conversion-Ereignis, Zuordnungszeitraum und Stichprobengröße.
Compare públicos e posicionamentos.|Exportação da plataforma, meta e datas|Gastos, resultados e anomalias|Confira o evento, a janela de atribuição e o tamanho da amostra.
`)
profile('auditAds', `
檢查各平台帳戶設定與成本。|同一期間的平台報表與設定|依風險排序的查核表|統一時區和幣別，避免重複計入跨平台轉換。
Review setup and spend across accounts.|Settings and exports for the same dates|Issues ranked by risk|Align time zones and currencies. Check for conversions claimed by multiple platforms.
複数の広告アカウントの設定と費用を確認します。|同じ期間の設定と媒体別の実績|リスク順の課題一覧|時差と通貨をそろえ、媒体間で成果の重複を調べます。
계정별 설정과 비용을 검토합니다.|같은 기간의 설정과 보고서|위험도별 문제 목록|시간대와 통화를 통일하고 중복 전환을 확인하세요.
Revisa la configuración y el gasto entre cuentas.|Ajustes e informes del mismo período|Incidencias ordenadas por riesgo|Unifica zonas horarias y monedas. Revisa las conversiones duplicadas.
Examinez les paramètres et coûts des comptes.|Réglages et rapports sur la même période|Problèmes classés par risque|Alignez les fuseaux et devises, puis repérez les conversions en double.
Vergleiche Kontoeinstellungen und Ausgaben.|Einstellungen und Berichte zum selben Zeitraum|Nach Risiko sortierte Befunde|Gleiche Zeitzonen und Währungen ab und prüfe doppelte Conversions.
Revise as configurações e os gastos das contas.|Configurações e relatórios do mesmo período|Problemas por nível de risco|Alinhe fusos e moedas e procure conversões duplicadas.
`)
profile('attribution', `
核對各來源記錄的轉換差異。|事件與成交報表、歸因設定|差異表和待驗證原因|比對事件識別碼、時區和回溯期間。
Reconcile conversions across sources.|Event and sales reports, attribution settings|Discrepancies and possible causes|Match event IDs, time zones and lookback windows.
複数の記録で成果件数を照合します。|イベントと売上の資料、貢献度の設定|差分と原因の候補|イベント ID、タイムゾーン、計測期間をそろえます。
출처별 전환 차이를 확인합니다.|이벤트와 매출 자료, 기여 설정|불일치와 예상 원인|이벤트 ID, 시간대, 전환 추적 기간을 대조하세요.
Concilia conversiones de varias fuentes.|Eventos, ventas y reglas de atribución|Diferencias y posibles causas|Coteja identificadores de eventos, zonas horarias y ventanas de atribución.
Rapprochez les conversions des différentes sources.|Événements, ventes et règles d’attribution|Écarts et causes possibles|Comparez les identifiants, les fuseaux et les périodes d’attribution.
Gleiche Conversions aus mehreren Quellen ab.|Ereignisse, Verkäufe und Attributionseinstellungen|Abweichungen und mögliche Gründe|Vergleiche Ereignis-IDs, Zeitzonen und Rückblickfenster.
Concilie conversões de diferentes fontes.|Eventos, vendas e regras de atribuição|Diferenças e possíveis causas|Compare IDs de evento, fusos e janelas de atribuição.
`)
profile('tracking', `
檢查瀏覽器和伺服器事件是否重複。|去識別的測試事件與同意狀態|配對記錄與遺漏欄位|比對事件名稱、時間、識別碼和同意設定。
Check for duplicate browser and server events.|Redacted test events and consent state|Matched events and missing fields|Compare names, timestamps, event IDs and consent settings.
ブラウザーとサーバーの二重計測を調べます。|匿名化したテストイベントと同意状態|対応表と不足項目|イベント名、時刻、ID、同意設定を照合します。
브라우저와 서버의 중복 이벤트를 찾습니다.|비식별 테스트 이벤트와 동의 상태|대응 목록과 누락 필드|이름, 시간, 이벤트 ID와 동의 설정을 대조하세요.
Busca eventos duplicados del navegador y servidor.|Eventos de prueba anonimizados y consentimiento|Correspondencias y campos ausentes|Compara nombres, horas, identificadores y permisos.
Repérez les doublons entre navigateur et serveur.|Événements de test anonymisés et consentement|Événements associés et champs manquants|Comparez noms, heures, identifiants et consentements.
Suche doppelte Browser- und Serverereignisse.|Anonymisierte Testereignisse und Einwilligungsstatus|Zuordnung und fehlende Felder|Vergleiche Namen, Zeitstempel, IDs und Einwilligungen.
Procure eventos duplicados do navegador e do servidor.|Eventos de teste anonimizados e consentimento|Correspondências e campos ausentes|Confira nomes, horários, IDs e consentimentos.
`)
profile('budget', `
試算各管道的預算調整。|支出上限、既有出價、成效|分配草案與風險|確認總額未超出上限，設定停止條件。
Model a revised budget split.|Spend cap, current bids and results|Proposed allocation and risks|Check the total against the cap and define stopping criteria.
媒体別の予算配分を試算します。|上限、現在の入札額、実績|配分案とリスク|合計が上限以内か確認し、中止条件を決めます。
매체별 예산 재배분을 계산합니다.|지출 한도, 기존 입찰가와 성과|배분안과 위험 요소|총액이 한도 이내인지 확인하고 중단 조건을 정하세요.
Simula un nuevo reparto del presupuesto.|Límite, pujas actuales y resultados|Propuesta y riesgos|Comprueba el total frente al límite y fija criterios de parada.
Simulez une nouvelle répartition.|Plafond, enchères actuelles et résultats|Répartition proposée et risques|Vérifiez le plafond total et fixez les critères d’arrêt.
Simuliere eine neue Budgetverteilung.|Kostenlimit, aktuelle Gebote und Leistung|Verteilungsvorschlag und Risiken|Prüfe die Gesamtsumme gegen das Limit und definiere Abbruchkriterien.
Simule uma nova divisão do orçamento.|Limite de gastos, lances e desempenho|Distribuição proposta e riscos|Compare o total com o limite e defina quando interromper.
`)
profile('experiment', `
設計只變更一項因素的對照測試。|假設、基準值、流量|分組、主指標與測試期|事先設定樣本需求、成功標準和停止條件。
Plan a test with one variable.|Hypothesis, baseline and traffic|Test groups, primary metric and duration|Set the sample size, decision rule and stopping criteria in advance.
一つの要因を変えて比較します。|仮説、基準値、流入量|比較群、主指標、期間|標本数、判定基準、中止条件を事前に決めます。
변수 하나만 바꾸는 실험을 설계합니다.|가설, 기준값과 유입량|비교 그룹, 핵심 지표와 기간|표본 수, 판정 기준과 중단 조건을 미리 정하세요.
Diseña una prueba con una variable.|Hipótesis, referencia y tráfico|Grupos, métrica principal y duración|Define antes el tamaño de muestra, el criterio de éxito y cuándo parar.
Testez une seule variable.|Hypothèse, référence et trafic|Groupes, indicateur principal et durée|Fixez à l’avance les effectifs et les critères de réussite et d’arrêt.
Plane einen Test mit nur einer Variablen.|Hypothese, Ausgangswert und Traffic|Gruppen, Hauptkennzahl und Laufzeit|Lege Stichprobengröße, Entscheidungsregel und Abbruchkriterien vorab fest.
Planeje um teste com uma variável.|Hipótese, base e tráfego|Grupos, métrica principal e duração|Defina antes o tamanho da amostra e os critérios de sucesso e parada.
`)
profile('assets', `
檢查素材是否適合目標版位。|圖片或影片、版位規格、成效|修改方向與替換順序|核對裁切、字幕、使用權與疲勞跡象。
Review creative for each placement.|Assets, specifications and results|Edits and replacement priorities|Check cropping, captions, usage rights and signs of fatigue.
掲載枠ごとに広告素材を評価します。|画像や動画、規格、実績|修正点と差し替え順|切り抜き、字幕、利用権、反応の低下を確認します。
게재 위치별 소재를 검토합니다.|이미지나 영상, 규격, 실적|수정안과 교체 순서|잘림, 자막, 사용권과 소재 피로도를 확인하세요.
Revisa la creatividad en cada ubicación.|Recursos, requisitos y resultados|Cambios y prioridades de reemplazo|Comprueba recortes, subtítulos, derechos y señales de fatiga.
Examinez les créations par emplacement.|Visuels, spécifications et résultats|Retouches et priorités de remplacement|Vérifiez le cadrage, les sous-titres, les droits et les signes de lassitude.
Prüfe Werbemittel pro Platzierung.|Bilder oder Videos, Vorgaben und Ergebnisse|Änderungen und Austauschpriorität|Prüfe Zuschnitt, Untertitel, Nutzungsrechte und Ermüdungseffekte.
Revise os criativos por posicionamento.|Materiais, requisitos e resultados|Ajustes e prioridades de troca|Confira cortes, legendas, direitos de uso e sinais de desgaste.
`)
profile('launch', `
整理廣告上線前的設定草案。|素材、連結、受眾、預算限制|活動草稿與待核准項目|複查日期、追蹤、連結與上限。發布需另行核准。
Prepare settings for a proposed campaign.|Assets, links, audience and budget cap|Campaign draft and pending approvals|Check dates, tracking, links and limits. Publishing needs separate approval.
広告の配信設定案をまとめます。|素材、リンク、対象者、予算上限|配信案と承認待ち項目|日程、計測、リンク、上限を確認します。公開には別途承認が必要です。
캠페인 설정 초안을 준비합니다.|소재, 링크, 대상, 예산 한도|캠페인 초안과 승인 대기 항목|일정, 추적, 링크와 한도를 확인하세요. 게시에는 별도 승인이 필요합니다.
Prepara los ajustes de campaña.|Recursos, enlaces, público y presupuesto máximo|Borrador y aprobaciones pendientes|Revisa fechas, seguimiento, enlaces y límites. Publicar requiere aprobación aparte.
Préparez les réglages d’une campagne.|Visuels, liens, audience et plafond|Brouillon et validations en attente|Vérifiez dates, suivi, liens et plafonds. La publication exige un accord distinct.
Entwirf die Kampagneneinstellungen.|Werbemittel, Links, Zielgruppe und Ausgabenlimit|Entwurf und fehlende Freigaben|Prüfe Termine, Tracking, Links und Limits. Veröffentlichung separat freigeben lassen.
Prepare as configurações da campanha.|Materiais, links, público e teto de gastos|Rascunho e aprovações pendentes|Revise datas, rastreamento, links e limites. A publicação exige aprovação separada.
`)
profile('monitor', `
找出兩份投放報表間的異常變動。|先後兩份報表與警戒值|變動幅度與待查項目|比對等長期間，排除未完整日期與轉換延遲。
Spot unexpected changes between reports.|Two dated exports and alert thresholds|Changes and checks to run|Use equal periods. Account for partial days and conversion lag.
配信実績の急変を特定します。|日付付きのレポート 2 件としきい値|変化量と確認事項|同じ長さの期間を使い、集計途中の日と成果の遅延を考慮します。
보고서 간의 이상 변화를 찾습니다.|날짜가 있는 보고서 두 개와 경고 기준|변화량과 확인 사항|기간 길이를 맞추고 미완료 일자와 전환 지연을 고려하세요.
Detecta cambios anómalos entre informes.|Dos informes con fecha y umbrales de alerta|Diferencias y puntos de revisión|Usa períodos iguales y considera días incompletos y conversiones tardías.
Repérez les variations inhabituelles.|Deux rapports datés et seuils d’alerte|Écarts et vérifications|Comparez des durées égales et tenez compte des jours incomplets et des conversions tardives.
Finde auffällige Änderungen zwischen Berichten.|Zwei datierte Berichte und Warnschwellen|Abweichungen und Prüfaufgaben|Vergleiche gleich lange Zeiträume und beachte unvollständige Tage und verzögerte Conversions.
Detecte mudanças fora do padrão.|Dois relatórios datados e limites de alerta|Variações e itens a verificar|Compare intervalos iguais e considere dias incompletos e conversões tardias.
`)
profile('optimize', `
根據成效提出可撤回的調整。|近期報表、目標與限制|優先順序、測試期與復原方案|每項建議列出基準、風險與撤回門檻。
Propose reversible changes based on results.|Recent reports, targets and constraints|Priorities, test period and rollback plan|Give each change a baseline, risk and rollback threshold.
実績から元に戻せる改善案を作ります。|直近の実績、目標、制約|優先度、検証期間、復元手順|変更ごとに基準値、リスク、元に戻す条件を示します。
성과를 토대로 되돌릴 수 있는 변경을 제안합니다.|최근 보고서, 목표와 제약|우선순위, 시험 기간과 복구 계획|변경마다 기준값과 위험, 복구 조건을 명시하세요.
Propón cambios reversibles según los resultados.|Informes recientes, metas y límites|Prioridades, período de prueba y plan de reversión|Indica el valor inicial, el riesgo y el umbral de reversión de cada cambio.
Proposez des ajustements réversibles.|Bilans récents, objectifs et contraintes|Priorités, durée du test et plan de retour|Précisez la référence, le risque et le seuil de retour pour chaque mesure.
Entwirf umkehrbare Optimierungen.|Aktuelle Berichte, Ziele und Grenzen|Prioritäten, Testdauer und Rücknahmeplan|Nenne je Änderung Ausgangswert, Risiko und Grenze für die Rücknahme.
Proponha mudanças reversíveis com base nos resultados.|Relatórios recentes, metas e restrições|Prioridades, duração do teste e plano de reversão|Indique a base, o risco e o limite para reverter cada mudança.
`)
profile('report', `
彙整投放結果並解釋與目標的差距。|報表、目標、比較期間|摘要、差異與建議|從總額重算比率，標明缺漏與估算值。
Summarize performance against targets.|Reports, targets and comparison dates|Summary, variances and recommendations|Recalculate ratios from totals. Label estimates and gaps.
目標に対する実績をまとめます。|実績、目標、比較期間|要約、差分、提案|合計から比率を再計算し、推定値と欠損を明示します。
목표 대비 실적을 요약합니다.|보고서, 목표와 비교 기간|요약, 차이와 권고 사항|합계로 비율을 다시 계산하고 추정치와 누락을 표시하세요.
Resume el rendimiento frente a las metas.|Informes, objetivos y períodos|Resumen, diferencias y sugerencias|Recalcula las tasas a partir de los totales. Señala estimaciones y lagunas.
Comparez les résultats aux objectifs.|Bilans, objectifs et périodes|Synthèse, écarts et conseils|Recalculez les ratios à partir des totaux et indiquez les estimations et les lacunes.
Vergleiche Ergebnisse mit Zielen.|Berichte, Ziele und Vergleichszeiträume|Überblick, Abweichungen und Vorschläge|Berechne Quoten aus Summen. Kennzeichne Lücken und Schätzwerte.
Compare os resultados com as metas.|Relatórios, metas e períodos|Resumo, desvios e sugestões|Recalcule as taxas pelos totais. Marque estimativas e lacunas.
`)
profile('setup', `
建立後續分析共用的專案資料。|業務目標、市場、管道與限制|專案摘要與待補設定|確認主要轉換、幣別、時區與資料權限。
Record the context for future analyses.|Business goal, markets, channels and limits|Project brief and missing settings|Confirm the main conversion, currency, time zone and data access.
今後の分析に必要な前提を整理します。|目的、市場、媒体、制約|案件概要と未設定項目|主な成果指標、通貨、タイムゾーン、データ権限を確認します。
향후 분석에 쓸 프로젝트 정보를 정리합니다.|사업 목표, 시장, 매체와 제한 사항|프로젝트 요약과 누락 설정|핵심 전환, 통화, 시간대와 데이터 접근 권한을 확인하세요.
Documenta el contexto para futuros análisis.|Objetivo, mercados, canales y restricciones|Ficha del proyecto y ajustes pendientes|Confirma la conversión principal, moneda, zona horaria y acceso a datos.
Documentez le contexte des analyses.|Objectif, marchés, canaux et limites|Fiche projet et réglages manquants|Confirmez la conversion principale, la devise, le fuseau et l’accès aux données.
Dokumentiere die Grundlagen für künftige Analysen.|Geschäftsziel, Märkte, Kanäle und Grenzen|Projektübersicht und offene Einstellungen|Bestätige Hauptconversion, Währung, Zeitzone und Datenzugriff.
Registre o contexto das próximas análises.|Objetivo, mercados, canais e limites|Resumo do projeto e configurações pendentes|Confirme a conversão principal, a moeda, o fuso e o acesso aos dados.
`)
profile('validate', `
驗證稽核結果的欄位與計算。|結構化輸出與原始匯出|錯誤位置與修正清單|核對必填欄位、單位、加總與證據來源。
Validate audit fields and calculations.|Structured results and source export|Error locations and corrections|Check required fields, units, totals and source references.
監査結果の項目と計算を検証します。|構造化した結果と元データ|エラー箇所と修正案|必須項目、単位、合計、参照元を照合します。
감사 결과의 필드와 계산을 검증합니다.|구조화된 결과와 원본 보고서|오류 위치와 수정 목록|필수 항목, 단위, 합계와 출처를 확인하세요.
Valida los campos y cálculos de la auditoría.|Resultados estructurados e informe original|Ubicación de errores y correcciones|Comprueba campos obligatorios, unidades, sumas y referencias.
Validez les champs et les calculs de l’audit.|Résultats structurés et export d’origine|Erreurs localisées et corrections|Vérifiez les champs requis, les unités, les totaux et les sources.
Validiere Felder und Berechnungen des Audits.|Strukturierte Ergebnisse und Quellexport|Fehlerstellen und Korrekturen|Prüfe Pflichtfelder, Einheiten, Summen und Quellenangaben.
Valide campos e cálculos da auditoria.|Resultados estruturados e arquivo original|Localização dos erros e correções|Confira campos obrigatórios, unidades, totais e referências.
`)
profile('extract', `
從單頁快照整理正文與結構。|頁面快照與來源網址|正文、標題、連結和中繼資料|對照原始快照，排除導覽重複項並標明遺漏。
Extract content and structure from a page snapshot.|Snapshot and source URL|Body, headings, links and metadata|Compare with the snapshot. Remove repeated navigation and flag omissions.
ページの記録から本文と構造を抽出します。|保存したページと URL|本文、見出し、リンク、メタデータ|元の記録と照合し、重複するナビを除き、不足を明示します。
저장한 페이지에서 본문과 구조를 추출합니다.|스냅샷과 출처 URL|본문, 제목, 링크와 메타데이터|원본과 대조해 중복 메뉴를 제거하고 누락을 표시하세요.
Extrae contenido y estructura de una página guardada.|Captura y URL original|Texto, encabezados, enlaces y metadatos|Compara con el original, elimina menús repetidos y marca ausencias.
Extrayez le contenu d’une page enregistrée.|Capture et URL source|Texte, titres, liens et métadonnées|Comparez avec l’original, retirez les menus répétés et signalez les omissions.
Extrahiere Inhalt und Struktur einer gespeicherten Seite.|Seitenkopie und Quell-URL|Text, Überschriften, Links und Metadaten|Vergleiche mit dem Original, entferne doppelte Navigation und markiere Lücken.
Extraia o conteúdo e a estrutura da página salva.|Captura e URL de origem|Texto, títulos, links e metadados|Compare com o original, remova menus repetidos e marque omissões.
`)
profile('tool', `
將反覆出現的搜尋問題轉成可用的小工具。|查詢範例、使用者輸入和計算規則|欄位、操作流程與測試範例|手動重算範例，另記錄完成率和自然搜尋來源。
Turn a recurring search question into a useful tool.|Sample queries, inputs and calculation rules|Fields, interaction flow and worked example|Reproduce the example by hand. Track completion and search referrals separately.
頻出の検索課題を小さなツールにします。|検索語例、入力値、計算規則|入力欄、手順、計算例|検算し、完了率と検索流入を分けて記録します。
반복되는 검색 질문을 도구로 설계합니다.|검색어 예시, 입력값과 계산 규칙|입력란, 사용 흐름과 예제|예제를 직접 검산하고 완료율과 검색 유입을 따로 추적하세요.
Convierte una consulta frecuente en una herramienta útil.|Consultas, datos de entrada y fórmulas|Campos, pasos y ejemplo resuelto|Recalcula el ejemplo y mide por separado el uso y las visitas desde buscadores.
Transformez une question fréquente en outil pratique.|Requêtes, entrées et règles de calcul|Champs, parcours et exemple résolu|Refaites le calcul et distinguez les utilisations complètes des visites issues des moteurs.
Entwirf ein Werkzeug für eine häufige Suchfrage.|Suchanfragen, Eingaben und Rechenregeln|Felder, Ablauf und Rechenbeispiel|Rechne das Beispiel nach. Erfasse Abschlüsse und Suchzugriffe getrennt.
Transforme uma pergunta frequente em ferramenta.|Consultas, entradas e regras de cálculo|Campos, fluxo e exemplo resolvido|Refaça o cálculo e meça separadamente as conclusões e o tráfego de busca.
`)
profile('directory', `
依受眾與收錄條件篩選產業目錄。|產品定位、目錄規則及費用|候選目錄與取捨依據|標明付費版位。此步驟不註冊或送件。
Screen directories for audience fit and eligibility.|Product profile, listing rules and fees|Shortlist and selection criteria|Flag paid placements. Do not register or submit listings.
読者層と登録条件で掲載先を選びます。|製品情報、掲載条件、費用|掲載候補と選定理由|有料枠を区別します。登録や申請は行いません。
대상과 등재 조건에 맞는 디렉터리를 선별합니다.|상품 정보, 등재 기준과 비용|후보와 선정 기준|유료 게재를 구분하고 가입하거나 제출하지 마세요.
Filtra directorios según el público y los requisitos.|Producto, reglas y tarifas|Candidatos y criterios|Señala las ubicaciones de pago. No registres ni envíes fichas.
Sélectionnez les annuaires selon le public et les conditions.|Produit, critères et tarifs|Sélection motivée|Signalez les placements payants. Ne créez ni compte ni fiche.
Prüfe Branchenverzeichnisse auf Zielgruppe und Anforderungen.|Produktprofil, Bedingungen und Kosten|Vorauswahl mit Begründung|Kennzeichne bezahlte Plätze. Keine Anmeldung oder Einreichung.
Selecione diretórios pelo público e pelos requisitos.|Produto, regras e tarifas|Lista de opções e critérios|Sinalize posições pagas. Não crie contas nem envie cadastros.
`)
profile('gap', `
找出其他網域有排名而本站樣本未見的查詢。|同一市場、日期及搜尋引擎的網域報表|待複核的關鍵字與網址|樣本未見時保留未知，勿斷言沒有排名。
Find competitor queries absent from your sample.|Domain reports for the same market, dates and engine|Queries and URLs to verify|An omitted query has unknown rank. Check the sample limits.
競合にあって自社の標本にない検索語を探します。|同一市場、期間、検索エンジンの比較資料|確認する検索語と URL|標本の範囲を調べ、記載のない順位は不明とします。
경쟁사 자료에만 나타난 검색어를 찾습니다.|시장, 기간과 검색 엔진이 같은 보고서|확인할 검색어와 URL|표본 범위를 확인하고 누락된 순위는 미상으로 두세요.
Detecta consultas de la competencia ausentes de la muestra propia.|Informes del mismo mercado, período y buscador|Consultas y URL por verificar|Comprueba los límites de la muestra. Deja sin determinar las posiciones ausentes.
Repérez les requêtes concurrentes absentes de votre échantillon.|Même marché, période et moteur|Requêtes et URL à vérifier|Contrôlez la couverture des données et laissez les positions absentes indéterminées.
Finde Suchbegriffe der Konkurrenz, die in der eigenen Stichprobe fehlen.|Berichte zu gleichem Markt, Zeitraum und Suchdienst|Zu prüfende Begriffe und URLs|Prüfe die Stichprobengröße. Fehlende Rankings bleiben unbekannt.
Encontre buscas da concorrência ausentes na sua amostra.|Mesmo mercado, período e buscador|Consultas e URLs a verificar|Confira o alcance da amostra. Deixe como desconhecidas as posições ausentes.
`)
profile('outreach', `
為有引用價值的內容找相關網站。|目標頁、已知連結與公開來源|候選網站、引用理由及聯絡草稿|區分提及、已取得的連結與待確認機會。不要寄送或購買連結。
Match a useful resource to relevant sites.|Target page, known links and public sources|Prospects, rationale and outreach drafts|Separate mentions, earned links and prospects. Do not send messages or buy links.
参照価値のある資料と掲載候補を結び付けます。|対象ページ、既存リンク、公開情報|候補、理由、依頼文案|言及、既存リンク、候補を区別します。送信や購入は行いません。
자료를 인용할 만한 관련 사이트를 찾습니다.|대상 페이지, 기존 링크와 공개 자료|후보, 선정 이유와 연락 초안|언급, 획득 링크와 후보를 구분하세요. 연락하거나 링크를 구매하지 마세요.
Busca sitios relevantes para un recurso útil.|Página, enlaces existentes y fuentes públicas|Candidatos, motivos y borradores de contacto|Distingue menciones, enlaces y candidatos. No envíes mensajes ni compres enlaces.
Repérez les sites susceptibles de citer une ressource.|Page, liens existants et sources publiques|Cibles, motifs et brouillons de prise de contact|Distinguez mentions, liens acquis et pistes. N’envoyez rien et n’achetez aucun lien.
Finde relevante Websites für eine nützliche Quelle.|Zielseite, bekannte Links und öffentliche Quellen|Kandidaten, Begründung und Kontaktentwurf|Trenne Erwähnungen, vorhandene Links und Vorschläge. Keine Nachrichten oder Linkkäufe.
Identifique sites relevantes para citar um recurso.|Página, links existentes e fontes públicas|Candidatos, motivos e rascunhos de contato|Separe menções, links obtidos e candidatos. Não envie mensagens nem compre links.
`)
