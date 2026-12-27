import {orderTerms as L} from './orders.mjs'

// zh-TW, en, ja, ko, es, fr, de, pt-BR
export default {
  [L.unfinished]:[
    '訂單只接受已結束的自然日，請檢查今天及未來的日期。',
    'Use completed calendar days for orders. Check for today’s date or future dates.',
    '注文は終了した日付のみ使用できます。本日以降の日付を確認してください。',
    '주문은 이미 끝난 날짜만 사용할 수 있습니다. 오늘 또는 미래 날짜가 있는지 확인하세요.',
    'Usa días completos para los pedidos. Revisa si hay fechas de hoy o futuras.',
    'Utilisez des jours révolus pour les commandes. Vérifiez les dates du jour et les dates futures.',
    'Für Bestellungen nur abgeschlossene Kalendertage verwenden. Heutige und künftige Daten prüfen.',
    'Use dias completos para os pedidos. Verifique se há datas de hoje ou futuras.'
  ],
  [L.gap]:[
    '兩期必須緊鄰分隔日。前期截至前一天，後期從次日開始。',
    'The first period must end the day before the cutoff and the second must start the day after.',
    '前期間は基準日の前日まで、後期間は翌日からにしてください。',
    '이전 기간은 기준일 전날에 끝나고 다음 기간은 그 다음 날에 시작해야 합니다.',
    'El primer periodo debe terminar el día anterior al corte y el segundo empezar al día siguiente.',
    'La première période doit finir la veille de la date de référence et la seconde commencer le lendemain.',
    'Der erste Zeitraum muss am Vortag des Stichtags enden und der zweite am Folgetag beginnen.',
    'O primeiro período deve terminar na véspera da data de corte e o segundo começar no dia seguinte.'
  ],
  [L.collapse]:[
    '歸因訂單驟降。請立即核對追蹤、付款與結帳、庫存及歸因設定，再判斷原因。',
    'Attributed orders fell sharply. Check tracking, payments and checkout, stock and attribution settings immediately before drawing conclusions.',
    '帰属注文が急減しました。原因を判断する前に、計測、決済・購入手続き、在庫、アトリビューション設定をすぐに確認してください。',
    '기여 주문이 급감했습니다. 원인을 판단하기 전에 추적, 결제, 재고, 기여 설정을 즉시 확인하세요.',
    'Caída brusca de pedidos atribuidos. Revisa de inmediato el seguimiento, el pago, el proceso de compra, el inventario y la atribución.',
    'Chute des commandes attribuées. Vérifiez immédiatement le suivi, le paiement, le parcours de commande, les stocks et les paramètres d’attribution.',
    'Zugeordnete Bestellungen stark gesunken. Sofort Tracking, Zahlung, Bestellablauf, Bestand und Zuordnung prüfen.',
    'Queda brusca dos pedidos atribuídos. Verifique agora o rastreamento, o pagamento, a finalização da compra, o estoque e a atribuição.'
  ],
  [L.fields]:[
    '訂單表只接受彙總欄位，請檢查欄名與格式。',
    'Only aggregate order columns are supported. Check the headers and format.',
    '注文集計の列のみ対応しています。列名と形式を確認してください。',
    '주문 집계 열만 지원합니다. 열 이름과 형식을 확인하세요.',
    'Solo se admiten columnas de pedidos agregados. Revisa los encabezados y el formato.',
    'Seules les colonnes de commandes agrégées sont acceptées. Vérifiez les en-têtes et le format.',
    'Nur aggregierte Bestelldaten sind zulässig. Prüfen Sie Spaltennamen und Format.',
    'Use apenas colunas de pedidos agregados. Confira os cabeçalhos e o formato.'
  ],
  [L.dates]:[
    '請使用有效日期 YYYY-MM-DD，結束日不得早於開始日。',
    'Use valid YYYY-MM-DD dates. The end cannot precede the start.',
    '日付は YYYY-MM-DD 形式で、終了日は開始日以降にしてください。',
    'YYYY-MM-DD 형식을 사용하세요. 종료일은 시작일보다 빠를 수 없습니다.',
    'Usa fechas válidas en formato YYYY-MM-DD. El fin no puede ser anterior al inicio.',
    'Utilisez des dates valides au format YYYY-MM-DD. La fin ne peut pas précéder le début.',
    'Verwenden Sie gültige Daten im Format YYYY-MM-DD. Das Ende darf nicht vor dem Anfang liegen.',
    'Use datas válidas no formato YYYY-MM-DD. O fim não pode ser anterior ao início.'
  ],
  [L.target]:[
    '請填寫完整的公開網址，不要帶帳號、參數或片段。',
    'Enter a full public URL without credentials, parameters or fragments.',
    '公開ページの完全な URL を入力してください。認証情報、パラメータ、フラグメントは除いてください。',
    '인증 정보, 매개변수, 프래그먼트가 없는 전체 공개 URL을 입력하세요.',
    'Introduce la URL pública completa sin credenciales, parámetros ni fragmentos.',
    'Indiquez une URL publique complète sans identifiants, paramètres ni fragment.',
    'Geben Sie die vollständige öffentliche URL ohne Zugangsdaten, Parameter oder Fragmente ein.',
    'Informe a URL pública completa sem credenciais, parâmetros ou fragmentos.'
  ],
  [L.counts]:[
    '請使用非負整數。購買工作階段不得超過到達工作階段或訂單數。',
    'Use nonnegative integers. Sessions with a purchase cannot exceed landing sessions or orders.',
    '0 以上の整数を使ってください。購入セッション数は流入セッション数と注文数のどちらも超えられません。',
    '0 이상의 정수를 사용하세요. 구매 세션 수는 방문 세션 수나 주문 수를 초과할 수 없습니다.',
    'Usa enteros no negativos. Las sesiones con compra no pueden superar las sesiones de entrada ni los pedidos.',
    'Utilisez des entiers positifs ou nuls. Les sessions avec achat ne peuvent dépasser les sessions d’entrée ni les commandes.',
    'Verwenden Sie ganze Zahlen ab null. Kaufsitzungen dürfen weder Einstiegssitzungen noch Bestellungen übersteigen.',
    'Use inteiros não negativos. As sessões com compra não podem superar as sessões de entrada nem os pedidos.'
  ],
  [L.amount]:[
    '收入使用小數點，最多四位小數。幣別使用三個字母，金額未知時留空。',
    'Use a decimal point, up to four decimal places and a three-letter currency code. Leave unknown amounts blank.',
    '売上は小数点以下 4 桁まで、通貨は英字 3 文字で入力します。不明な金額は空欄にしてください。',
    '소수점은 마침표로 최대 네 자리까지, 통화는 영문 세 자리로 입력하세요. 모르는 금액은 비워 두세요.',
    'Usa punto decimal, hasta cuatro decimales y una moneda de tres letras. Deja en blanco los importes desconocidos.',
    'Utilisez un point, quatre décimales au maximum et un code devise à trois lettres. Laissez vides les montants inconnus.',
    'Verwenden Sie einen Dezimalpunkt, bis zu vier Nachkommastellen und einen dreistelligen Währungscode. Unbekannte Beträge bleiben leer.',
    'Use ponto decimal, até quatro casas e código de moeda de três letras. Deixe os valores desconhecidos em branco.'
  ],
  [L.waiting]:['等待可比較的訂單資料','Waiting for comparable orders','比較できる注文データを待っています','비교 가능한 주문 데이터 대기 중','Faltan pedidos comparables','En attente de commandes comparables','Vergleichbare Bestelldaten fehlen','Aguardando pedidos comparáveis'],
  [L.needed]:[
    '請提供目標網址、生效日與兩期已歸因的訂單彙總。',
    'Provide a target URL, the change date and attributed order totals for both periods.',
    '対象 URL、変更日、両期間の成果帰属が分かる注文集計を入力してください。',
    '대상 URL, 변경일 및 두 기간의 기여 주문 집계를 제공하세요.',
    'Indica la URL objetivo, la fecha del cambio y los totales de pedidos atribuidos de ambos períodos.',
    'Indiquez l’URL cible, la date de modification et les commandes attribuées pour les deux périodes.',
    'Geben Sie Ziel-URL, Änderungsdatum und zugeordnete Bestellungen für beide Zeiträume an.',
    'Forneça a URL de destino, a data da alteração e os totais de pedidos atribuídos nos dois períodos.'
  ],
  [L.windows]:[
    '兩期都排除生效日。前後各提供一列等長時段的彙總。',
    'Exclude the change date. Supply one summary row on each side for periods of equal length.',
    '変更日を除き、その前後に同じ長さの期間を設定し、集計を各 1 行ずつ入力してください。',
    '변경일은 제외하세요. 변경 전후로 길이가 같은 기간의 합계를 한 행씩 입력하세요.',
    'Excluye el día del cambio. Usa una fila de resumen por período, de igual duración antes y después.',
    'Excluez le jour de la modification. Fournissez une ligne par période de même durée avant et après.',
    'Lassen Sie den Änderungstag aus. Geben Sie für gleich lange Zeiträume davor und danach je eine Summenzeile an.',
    'Exclua o dia da alteração. Forneça uma linha de resumo por período, com duração igual antes e depois.'
  ],
  [L.scope]:[
    '核對目標頁、管道、裝置、市場、歸因方式和幣別，兩期須一致。',
    'Match the landing page, channel, device, market, attribution model and currency across periods.',
    '対象ページ、チャネル、端末、市場、アトリビューションモデル、通貨を両期間で揃えてください。',
    '두 기간의 방문 페이지, 채널, 기기, 시장, 기여 모델 및 통화를 일치시키세요.',
    'Comprueba que la página, el canal, el dispositivo, el mercado, el modelo de atribución y la moneda coincidan.',
    'Vérifiez que la page, le canal, l’appareil, le marché, le modèle d’attribution et la devise sont identiques.',
    'Zielseite, Kanal, Gerät, Markt, Attributionsmodell und Währung müssen in beiden Zeiträumen übereinstimmen.',
    'Confira se página, canal, dispositivo, mercado, modelo de atribuição e moeda coincidem nos dois períodos.'
  ],
  [L.ambiguous]:[
    '同組有多個等長的候選時段，請只保留一對。未自動選取或加總。',
    'Several equal-length periods fit the same group. Keep one pair. No periods were selected or summed automatically.',
    '同じグループに同じ長さの期間が複数あります。1 組だけ残してください。自動選択や合算はしていません。',
    '같은 그룹에 길이가 같은 후보 기간이 여러 개입니다. 한 쌍만 남겨 주세요. 자동 선택이나 합산은 하지 않았습니다.',
    'Hay varios períodos de igual duración en el grupo. Conserva un par. No se seleccionaron ni sumaron automáticamente.',
    'Plusieurs périodes de même durée conviennent. Gardez une paire. Aucune sélection ni addition automatique.',
    'Mehrere gleich lange Zeiträume passen zur Gruppe. Behalten Sie ein Paar. Es wurde nichts automatisch ausgewählt oder summiert.',
    'Há vários períodos de mesma duração no grupo. Mantenha um par. Não houve seleção nem soma automática.'
  ],
  [L.missing]:[
    '缺少明確的歸因訂單數，不能用購買工作階段或結帳次數代替。',
    'Attributed order counts are missing. Purchase sessions and checkout events cannot substitute for orders.',
    '帰属が分かる注文数が必要です。購入セッション数や決済手続き回数では代用できません。',
    '기여 주문 수가 없습니다. 구매 세션이나 결제 진입 횟수로 대체할 수 없습니다.',
    'Falta el número de pedidos atribuidos. Las sesiones con compra y los eventos de pago no lo sustituyen.',
    'Les commandes attribuées manquent. Les sessions avec achat et les passages en caisse ne les remplacent pas.',
    'Zugeordnete Bestellungen fehlen. Kaufsitzungen und Checkout-Ereignisse sind kein Ersatz.',
    'Falta a contagem de pedidos atribuídos. Sessões com compra e eventos de checkout não substituem pedidos.'
  ],
  [L.skipped]:['部分資料未參與比較','Some data was excluded','一部のデータを比較から除外しました','일부 데이터는 비교에서 제외됨','Se excluyeron algunos datos','Certaines données ont été exclues','Einige Daten wurden ausgeschlossen','Alguns dados foram excluídos'],
  [L.matched]:['已比較 {0} 組歸因訂單','Attributed order groups compared · {0}','帰属注文の比較グループ数 · {0}','비교한 기여 주문 그룹 · {0}','Grupos de pedidos atribuidos comparados · {0}','Groupes de commandes attribuées comparés · {0}','Verglichene Bestellgruppen mit Zuordnung · {0}','Grupos de pedidos atribuídos comparados · {0}'],
  [L.groups]:[
    '各組分開顯示，不合計重疊期間或不同統計範圍。',
    'Groups are shown separately. Do not add overlapping periods or different segments.',
    'グループを個別に表示しています。期間が重なる集計や異なる条件の集計は合算しないでください。',
    '그룹은 따로 표시합니다. 겹치는 기간이나 다른 조건의 값은 더하지 마세요.',
    'Los grupos se muestran por separado. No sumes períodos solapados ni segmentos distintos.',
    'Les groupes sont séparés. Ne cumulez pas les périodes qui se chevauchent ni les segments différents.',
    'Gruppen werden getrennt angezeigt. Addieren Sie keine überlappenden Zeiträume oder unterschiedlichen Segmente.',
    'Os grupos aparecem separados. Não some períodos sobrepostos ou segmentos diferentes.'
  ],
  [L.context]:['{0} 天 · {1} 至 {2} → {3} 至 {4}','{0} days · {1} to {2} → {3} to {4}','{0} 日間 · {1}～{2} → {3}～{4}','{0}일 · {1}~{2} → {3}~{4}','{0} días · {1} a {2} → {3} a {4}','{0} jours · {1} au {2} → {3} au {4}','{0} Tage · {1} bis {2} → {3} bis {4}','{0} dias · {1} a {2} → {3} a {4}'],
  [L.limits]:[
    '前後變化無法證明因果。請核對退款、促銷、庫存和歸因期間。',
    'A before-and-after change does not establish causation. Check refunds, promotions, inventory and attribution windows.',
    '前後の差だけでは因果関係は分かりません。返金、販促、在庫、成果の計測期間を確認してください。',
    '전후 변화만으로 인과관계를 입증할 수 없습니다. 환불, 프로모션, 재고 및 기여 기간을 확인하세요.',
    'Un cambio temporal no demuestra causalidad. Revisa devoluciones, promociones, existencias y ventanas de atribución.',
    'Un écart avant et après ne prouve pas la causalité. Vérifiez remboursements, promotions, stocks et fenêtres d’attribution.',
    'Ein Vorher-nachher-Vergleich belegt keine Ursache. Prüfen Sie Erstattungen, Aktionen, Bestand und Attributionsfenster.',
    'A mudança entre períodos não prova causalidade. Confira reembolsos, promoções, estoque e janelas de atribuição.'
  ],
  [L.sparse]:[
    '至少一期不足 30 次工作階段或 5 筆訂單，樣本較小。先擴大觀察期間。',
    'One period has fewer than 30 sessions or 5 orders. The sample is small. Extend the observation window.',
    'いずれかの期間が 30 セッション未満または 5 注文未満です。標本が小さいため、観察期間を延ばしてください。',
    '한 기간 이상에서 세션이 30회 미만이거나 주문이 5건 미만입니다. 표본이 작으므로 관찰 기간을 늘리세요.',
    'Algún período tiene menos de 30 sesiones o 5 pedidos. La muestra es pequeña. Amplía la observación.',
    'Au moins une période compte moins de 30 sessions ou 5 commandes. L’échantillon est réduit. Prolongez l’observation.',
    'Mindestens ein Zeitraum hat weniger als 30 Sitzungen oder 5 Bestellungen. Erweitern Sie die kleine Stichprobe.',
    'Um dos períodos tem menos de 30 sessões ou 5 pedidos. A amostra é pequena. Amplie o período de observação.'
  ],
  [L.incomplete]:[
    '缺少收入或有效的工作階段分母，相關指標保留未測。',
    'Revenue or a valid session denominator is missing. Affected metrics remain unmeasured.',
    '売上または有効なセッション数が不足しています。該当する指標は未測定です。',
    '매출 또는 유효한 세션 분모가 없습니다. 관련 지표는 미측정으로 유지합니다.',
    'Faltan ingresos o un número válido de sesiones. Las métricas afectadas quedan sin medir.',
    'Les revenus ou un dénominateur de sessions valide manquent. Les indicateurs concernés restent non mesurés.',
    'Umsatz oder gültige Sitzungszahl fehlt. Betroffene Kennzahlen bleiben ungemessen.',
    'Falta receita ou um denominador válido de sessões. As métricas afetadas ficam sem medição.'
  ],
  [L.sessions]:['到達工作階段','Landing sessions','流入セッション','방문 세션','Sesiones de entrada','Sessions d’entrée','Einstiegssitzungen','Sessões de entrada'],
  [L.orders]:['歸因訂單','Attributed orders','帰属注文数','기여 주문 수','Pedidos atribuidos','Commandes attribuées','Zugeordnete Bestellungen','Pedidos atribuídos'],
  [L.revenue]:['歸因收入','Attributed revenue','帰属売上','기여 매출','Ingresos atribuidos','Revenus attribués','Zugeordneter Umsatz','Receita atribuída'],
  [L.ordersPer100]:['每百次工作階段訂單數','Orders per 100 sessions','100 セッションあたり注文数','세션 100회당 주문 수','Pedidos por 100 sesiones','Commandes pour 100 sessions','Bestellungen je 100 Sitzungen','Pedidos por 100 sessões'],
  [L.revenuePerOrder]:[
    '平均每筆歸因收入','Average attributed revenue per order','注文 1 件あたりの平均帰属売上','주문당 평균 기여 매출',
    'Ingresos atribuidos medios por pedido','Revenu attribué moyen par commande',
    'Durchschnittlicher zugeordneter Umsatz pro Bestellung','Receita média atribuída por pedido'
  ],
  [L.noOrderBase]:[
    '至少一期的訂單數為零，兩期平均每筆歸因收入皆保留未測。',
    'At least one period has zero orders. Average attributed revenue per order is unavailable for both periods.',
    '少なくとも一方の期間の注文数がゼロのため、両期間とも注文 1 件あたりの平均帰属売上を表示できません。',
    '한 기간 이상에서 주문이 없어 두 기간 모두 주문당 평균 기여 매출을 계산하지 않습니다.',
    'Al menos un período tiene cero pedidos. Los ingresos atribuidos medios por pedido no están disponibles en ninguno de los dos períodos.',
    'Au moins une période ne comporte aucune commande. Le revenu attribué moyen par commande est indisponible pour les deux périodes.',
    'In mindestens einem Zeitraum gab es keine Bestellungen. Der zugeordnete Umsatz pro Bestellung bleibt für beide Zeiträume offen.',
    'Pelo menos um período não teve pedidos. A receita média atribuída por pedido fica indisponível nos dois períodos.'
  ],
  [L.revenueDrop]:[
    '訂單增加，但歸因總收入下降。先核對實收金額、退款、折扣和商品組合。',
    'Orders rose while total attributed revenue fell. Check payments received, refunds, discounts and product mix first.',
    '注文数は増えましたが、帰属売上の総額は減少しました。まず入金額、返金、割引、商品構成を確認してください。',
    '주문이 늘었지만 총 기여 매출은 줄었습니다. 수납액, 환불, 할인, 상품 구성을 먼저 확인하세요.',
    'Aumentaron los pedidos y bajaron los ingresos totales atribuidos. Revisa primero los cobros, reembolsos, descuentos y la combinación de productos.',
    'Les commandes ont augmenté et le revenu total attribué a baissé. Vérifiez en priorité les encaissements, les remboursements, les remises et la répartition des produits vendus.',
    'Die Bestellungen stiegen, der gesamte zugeordnete Umsatz sank. Prüfen Sie zuerst Zahlungseingänge, Erstattungen, Rabatte und den Produktmix.',
    'Os pedidos aumentaram e a receita total atribuída caiu. Confira primeiro os pagamentos recebidos, reembolsos, descontos e a composição dos produtos vendidos.'
  ],
  [L.revenuePerSession]:['每次工作階段收入','Revenue per session','セッションあたり売上','세션당 매출','Ingresos por sesión','Revenu par session','Umsatz je Sitzung','Receita por sessão'],
  [L.convertingSessions]:['購買工作階段','Sessions with a purchase','購入セッション','구매 세션','Sesiones con compra','Sessions avec achat','Kaufsitzungen','Sessões com compra'],
  [L.conversionRate]:['購買工作階段占比','Share of sessions with a purchase','購入セッション率','구매 세션 비율','Porcentaje de sesiones con compra','Part des sessions avec achat','Anteil der Kaufsitzungen','Parcela de sessões com compra'],
  [L.points]:['個百分點','pp','ポイント','%p','pp','pt','Prozentpunkte','p.p.'],
  [L.unknown]:['未測','Unmeasured','未測定','미측정','Sin medir','Non mesuré','Nicht gemessen','Não medido'],
  [L.inspectTraffic]:[
    '訂單增加，但每百次工作階段訂單數未上升。先核對流量組成與到達後的購買路徑。',
    'Orders rose without a rise in orders per 100 sessions. Check traffic mix and the path to purchase.',
    '注文総数は増えましたが、100 セッションあたりの注文数は増えていません。流入の構成と購入経路を確認してください。',
    '주문은 늘었지만 세션 100회당 주문은 늘지 않았습니다. 유입 구성과 구매 경로를 확인하세요.',
    'Aumentaron los pedidos, pero no los pedidos por 100 sesiones. Revisa la mezcla de tráfico y el recorrido de compra.',
    'Les commandes ont augmenté, mais pas les commandes pour 100 sessions. Examinez les sources de trafic et le parcours d’achat.',
    'Bestellungen stiegen, Bestellungen je 100 Sitzungen jedoch nicht. Prüfen Sie Besuchermix und Kaufweg.',
    'Os pedidos aumentaram, mas os pedidos por 100 sessões não. Confira a composição do tráfego e o caminho de compra.'
  ],
  [L.inspectValue]:[
    '每次工作階段收入下降。先核對折扣、退款和商品組合，再考慮擴大投入。',
    'Revenue per session fell. Check discounts, refunds and product mix before investing more.',
    'セッションあたりの売上が下がりました。投資を増やす前に値引き、返金、商品構成を確認してください。',
    '세션당 매출이 하락했습니다. 투자를 늘리기 전에 할인, 환불, 상품 구성을 확인하세요.',
    'Bajaron los ingresos por sesión. Revisa descuentos, devoluciones y surtido antes de invertir más.',
    'Le revenu par session baisse. Vérifiez remises, remboursements et assortiment avant d’investir davantage.',
    'Der Umsatz je Sitzung sank. Prüfen Sie Rabatte, Erstattungen und Produktmix vor weiteren Investitionen.',
    'A receita por sessão caiu. Confira descontos, reembolsos e mix de produtos antes de investir mais.'
  ],
  [L.inspectPath]:[
    '每百次工作階段訂單數下降。依裝置核對商品入口、加購與結帳記錄。',
    'Orders per 100 sessions fell. Check product links, cart additions and checkout records by device.',
    '100 セッションあたりの注文数が減りました。端末別に商品リンク、カート追加、決済記録を確認してください。',
    '세션 100회당 주문이 줄었습니다. 기기별 상품 링크, 장바구니 추가 및 결제 기록을 확인하세요.',
    'Bajaron los pedidos por 100 sesiones. Revisa por dispositivo los enlaces de producto, el carrito y el pago.',
    'Les commandes pour 100 sessions diminuent. Vérifiez les liens produits, les ajouts au panier et les paiements par appareil.',
    'Die Bestellungen je 100 Sitzungen sanken. Prüfen Sie Produktlinks, Warenkorbzugänge und Checkout je Gerät.',
    'Os pedidos por 100 sessões caíram. Confira links de produtos, adições ao carrinho e registros de checkout por dispositivo.'
  ],
  [L.observe]:[
    '保留改動記錄，按相同條件再核對一個等長時段與實際訂單。',
    'Keep the change log and verify actual orders in another equal period with the same filters.',
    '変更記録を残し、同じ条件で次の同じ長さの期間と実注文を確認してください。',
    '변경 기록을 보관하고 같은 조건과 기간 길이로 다음 실제 주문을 확인하세요.',
    'Conserva el registro y verifica los pedidos reales en otro período igual con los mismos filtros.',
    'Conservez le journal et vérifiez les commandes réelles sur une nouvelle période identique avec les mêmes filtres.',
    'Bewahren Sie das Änderungsprotokoll auf und prüfen Sie tatsächliche Bestellungen im nächsten gleich langen Zeitraum mit denselben Filtern.',
    'Guarde o histórico e confira os pedidos reais em outro período de mesma duração com os mesmos filtros.'
  ],
  [L.split]:[
    '分別檢查各組訂單與每次工作階段收入，再決定下一項測試。',
    'Review orders and revenue per session in each group before choosing the next test.',
    'グループ別に注文数とセッションあたり売上を確認してから、次のテストを選んでください。',
    '각 그룹의 주문과 세션당 매출을 확인한 후 다음 테스트를 선택하세요.',
    'Revisa los pedidos y los ingresos por sesión de cada grupo antes de elegir la siguiente prueba.',
    'Examinez les commandes et le revenu par session de chaque groupe avant de choisir le prochain test.',
    'Prüfen Sie Bestellungen und Umsatz je Sitzung je Gruppe, bevor Sie den nächsten Test festlegen.',
    'Confira pedidos e receita por sessão em cada grupo antes de escolher o próximo teste.'
  ]
}
