import {unassigned,rowLimit} from './evidence-scope.mjs'

export const evidenceTranslations={
  'H2–H6 标题':["H2–H6 標題","H2–H6 headings","H2–H6 見出し","H2–H6 제목","Títulos H2–H6","Titres H2–H6","Überschriften H2–H6","Títulos H2–H6"],
  '链接目标':["連結目標","Link destinations","リンク先","링크 대상","Destinos de enlaces","Destinations des liens","Linkziele","Destinos dos links"],
  'JSON-LD · 价格':["JSON-LD · 價格","JSON-LD · Price","JSON-LD · 価格","JSON-LD · 가격","JSON-LD · Precio","JSON-LD · Prix","JSON-LD · Preis","JSON-LD · Preço"],
  'JSON-LD · 库存':["JSON-LD · 庫存","JSON-LD · Availability","JSON-LD · 在庫","JSON-LD · 재고","JSON-LD · Disponibilidad","JSON-LD · Disponibilité","JSON-LD · Verfügbarkeit","JSON-LD · Estoque"],
  '核对已有选购入口':["核對已有選購入口","Review existing shopping links","既存の購入導線を確認","기존 쇼핑 링크 확인","Revisar enlaces de compra","Vérifier les liens d’achat","Einkaufslinks prüfen","Revisar links de compra"],
  '商品前的分类链接':["商品前的分類連結","Category links before products","商品より前のカテゴリリンク","상품 앞의 카테고리 링크","Enlaces de categoría antes de los productos","Liens de catégorie avant les produits","Kategorielinks vor Produkten","Links de categoria antes dos produtos"],
  '先检查已有入口是否可见，再按设备比较入口点击、商品浏览和加购占比。':["先檢查已有入口是否可見，再按裝置比較入口點擊、商品瀏覽和加入購物車的比例。","Check that shoppers can see the links. Compare link clicks, product views and add-to-cart rates by device.","リンクの表示を確認し、クリック、商品閲覧、カート追加率を端末別に比較します。","링크 노출을 확인하고 기기별 클릭, 상품 조회 및 장바구니 추가율을 비교하세요.","Comprueba la visibilidad y compara clics, vistas y añadidos al carrito por dispositivo.","Vérifiez la visibilité puis comparez les clics, les vues et les ajouts au panier par appareil.","Sichtbarkeit prüfen und Klicks, Produktaufrufe sowie Warenkorbraten je Gerät vergleichen.","Verifique a visibilidade e compare cliques, visualizações e adições ao carrinho por dispositivo."],
  '待核对':["待核對","To verify","要確認","확인 필요","Por verificar","À vérifier","Zu prüfen","A verificar"],
  '款式与实时库存':["款式與即時庫存","Variant and current stock","バリエーションと現在の在庫","옵션과 현재 재고","Variante y existencias actuales","Variante et stock actuel","Variante und aktueller Bestand","Variante e estoque atual"],
  '核对所选款式、购买按钮和当前库存。信息不一致时暂停推荐。':["核對所選款式、購買按鈕和目前庫存。資訊不一致時暫停推薦。","Check the selected variant, purchase button and live stock. Hold recommendations if they disagree.","選択した種類、購入ボタン、現在の在庫を照合し、矛盾があれば推奨を保留します。","선택한 옵션, 구매 버튼과 재고가 일치하는지 확인하세요. 다르면 추천을 보류하세요.","Contrasta la variante elegida, el botón de compra y el stock actual. Si difieren, no recomiendes el producto.","Vérifiez la variante, le bouton d’achat et le stock actuel. En cas de divergence, suspendez la recommandation.","Variante, Kaufbutton und Bestand prüfen. Bei Widersprüchen keine Empfehlung geben.","Confira a variante, o botão de compra e o estoque. Havendo divergência, suspenda a recomendação."],
  '实际尺寸':["實際尺寸","Actual dimensions","実寸","실제 치수","Medidas reales","Dimensions réelles","Tatsächliche Maße","Medidas reais"],
  '佩戴方式':["佩戴方式","How to wear","装着方法","착용 방법","Cómo se lleva","Mode de port","Trageweise","Como usar"],
  '配送范围':["配送範圍","Delivery area","配送地域","배송 지역","Zona de entrega","Zone de livraison","Liefergebiet","Área de entrega"],

  '缺少可核实的精确页筛选条件。':[
    '缺少可核實的精確頁面篩選條件。','The exact page filter could not be verified.',
    '対象ページの完全一致フィルタを確認できません。','정확히 일치하는 페이지 필터를 확인할 수 없습니다.',
    'No se pudo verificar el filtro de página exacta.','Impossible de vérifier le filtre de page exacte.',
    'Der exakte Seitenfilter konnte nicht geprüft werden.','Não foi possível verificar o filtro de página exata.'
  ],
  [unassigned]:[
    '查詢僅用於篩選。請依目標頁精確篩選後重新匯出，填寫日期、市場、裝置和完整網址或路徑，再判斷是否改稿。',
    'Use these queries for screening only. Export again with an exact page filter and enter the dates, market, device and full URL or path before considering edits.',
    'クエリは候補の絞り込み専用です。対象ページと完全一致する条件で再度エクスポートし、期間、市場、デバイス、完全な URL またはパスを入力してから編集を検討してください。',
    '검색어는 후보를 고르는 데만 사용하세요. 대상 페이지와 정확히 일치하도록 필터링해 다시 내보내고 기간, 시장, 기기, 전체 URL 또는 경로를 입력한 뒤 수정 여부를 판단하세요.',
    'Usa las consultas solo para seleccionar candidatos. Antes de editar, vuelve a exportar con un filtro de página exacta e indica fechas, mercado, dispositivo y URL completa o ruta.',
    'Utilisez les requêtes pour le tri uniquement. Avant de modifier la page, refaites un export avec un filtre de page exacte et indiquez les dates, le marché, l’appareil et l’URL complète ou le chemin.',
    'Die Suchanfragen dienen nur zur Vorauswahl. Vor Änderungen erneut mit exaktem Seitenfilter exportieren und Zeitraum, Markt, Gerät und vollständige URL oder Pfad angeben.',
    'Use as consultas apenas para triagem. Antes de editar, exporte de novo com o filtro de página exata e informe as datas, o mercado, o dispositivo e a URL completa ou o caminho.'
  ],
  [rowLimit]:[
    '查詢表正好有 1,000 列，可能已達匯出上限。請核對篩選範圍，勿將可見列視為全部資料。',
    'Exactly 1,000 query rows may indicate an export limit. Check the filters before treating the visible rows as the full dataset.',
    'クエリがちょうど 1,000 行です。エクスポート上限に達した可能性があるため、表示行がすべてと判断する前に条件を確認してください。',
    '검색어가 정확히 1,000행이므로 내보내기 한도에 도달했을 수 있습니다. 필터를 확인하고 표시된 행이 전체라고 가정하지 마세요.',
    'Hay exactamente 1.000 filas de consultas. Puede ser el límite de exportación. Revisa los filtros antes de suponer que ves todos los datos.',
    'Le tableau contient exactement 1 000 requêtes. La limite d’export est peut-être atteinte. Vérifiez les filtres avant de considérer ces lignes comme exhaustives.',
    'Genau 1.000 Suchanfragen können auf ein Exportlimit hinweisen. Prüfen Sie die Filter, bevor Sie die sichtbaren Zeilen als vollständig betrachten.',
    'Há exatamente 1.000 linhas de consultas. Pode ser o limite de exportação. Confira os filtros antes de considerar os dados completos.'
  ],
  'H1 文本':['H1 文字','H1 text','H1 のテキスト','H1 텍스트','Texto de H1','Texte H1','H1-Text','Texto do H1'],
  '正文段落':['正文段落','Body paragraphs','本文の段落','본문 단락','Párrafos del cuerpo','Paragraphes du corps','Textabsätze','Parágrafos do corpo'],
  '图片替代文本':['圖片替代文字','Image alt text','画像の代替テキスト','이미지 대체 텍스트','Texto alternativo de imágenes','Texte alternatif des images','Bildalternativtexte','Texto alternativo das imagens'],
  '已记录基线':['已記錄基準','Baseline recorded','基準を記録済み','기준 기록됨','Referencia guardada','Référence enregistrée','Ausgangswert erfasst','Referência salva'],
  '已变化':['已變更','Changed','変更あり','변경됨','Cambió','Modifié','Geändert','Alterado'],
  '未变化':['未變更','Unchanged','変更なし','변경 없음','Sin cambios','Inchangé','Unverändert','Sem alterações'],
  '首处差异 · 第 {0} 项':['首次差異 · 第 {0} 項','First difference · item {0}','最初の相違点 · {0} 件目','첫 번째 차이 · {0}번째 항목','Primera diferencia · elemento {0}','Première différence · élément {0}','Erster Unterschied · Element {0}','Primeira diferença · item {0}'],
  '旧基线只有计数，无法判断文字是否变化。保存新基线即可在下次复查文字。':[
    '舊基準只有計數，無法判斷文字是否變更。儲存新基準即可在下次複查文字。',
    'This older baseline only has counts. Save a new baseline to check text changes on the next review.',
    '古い基準は件数のみのため、文章の変更を判定できません。新しい基準を保存すると、次回から比較できます。',
    '이전 기준에는 개수만 있어 텍스트 변경 여부를 알 수 없습니다. 새 기준을 저장하면 다음 검토에서 확인할 수 있습니다.',
    'Esta referencia anterior solo tiene recuentos. Guarda una nueva para detectar cambios de texto en la próxima revisión.',
    'Cette ancienne référence ne contient que des nombres. Enregistrez une nouvelle référence pour vérifier les changements de texte au prochain contrôle.',
    'Diese ältere Vergleichsbasis enthält nur Zählwerte. Speichern Sie eine neue, um beim nächsten Mal Textänderungen zu prüfen.',
    'Esta referência antiga só contém contagens. Salve uma nova para detectar mudanças no texto na próxima revisão.'
  ]
}
