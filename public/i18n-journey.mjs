import {journeyLabels as l,journeyErrors as e,journeyReasons as r,journeyActions as a,journeyNotes as n} from './journey.mjs'

// zh-TW, en, ja, ko, es, fr, de, pt-BR
const dictionary={
  [l.journey]:['到站後的購買路徑','Purchase journey after landing','流入後の購入経路','방문 후 구매 여정','Recorrido de compra tras la llegada','Parcours d’achat après l’arrivée','Kaufweg nach dem Einstieg','Jornada de compra após a entrada'],
  [l.pageScope]:['單頁統計','Single page','単一ページ','단일 페이지','Una página','Page unique','Einzelseite','Página individual'],
  [l.groupScope]:[
    '路徑群組的資料，無法歸給單頁','Path group totals. Do not attribute these to one page.',
    'パスグループの合計です。単一ページには帰属できません。','경로 그룹 합계입니다. 단일 페이지에 귀속할 수 없습니다.',
    'Totales del grupo de rutas. No los atribuyas a una sola página.','Totaux du groupe de chemins, à ne pas attribuer à une seule page.',
    'Gesamtwerte einer Pfadgruppe. Keiner einzelnen Seite zurechnen.','Totais do grupo de caminhos. Não atribua a uma única página.'
  ],
  [l.sessions]:['到站工作階段總數','Total landing sessions','流入セッション総数','전체 방문 세션','Total de sesiones de entrada','Total des sessions d’entrée','Einstiegssitzungen insgesamt','Total de sessões de entrada'],
  [l.viewedProductSessions]:['瀏覽商品的工作階段','Sessions with a product view','商品を閲覧したセッション','상품을 본 세션','Sesiones con vista de producto','Sessions avec vue de produit','Sitzungen mit Produktansicht','Sessões com visualização de produto'],
  [l.viewedCollectionSessions]:['瀏覽集合的工作階段','Sessions with a collection view','コレクションを閲覧したセッション','컬렉션을 본 세션','Sesiones con vista de colección','Sessions avec vue de collection','Sitzungen mit Kollektionsansicht','Sessões com visualização de coleção'],
  [l.anyCommerceSessions]:['瀏覽商品或集合的工作階段（去重）','Unique sessions with a product or collection view','商品またはコレクションの閲覧（重複除外）','상품 또는 컬렉션을 본 고유 세션','Sesiones únicas con vista de producto o colección','Sessions uniques avec vue de produit ou de collection','Eindeutige Sitzungen mit Produkt- oder Kollektionsansicht','Sessões únicas com visualização de produto ou coleção'],
  [l.bounces]:['跳出工作階段','Bounced sessions','直帰セッション','이탈 세션','Sesiones con rebote','Sessions avec rebond','Sitzungen mit Absprung','Sessões com rejeição'],
  [l.addToCartSessions]:['加入購物車的工作階段','Sessions with an add to cart','カートに追加したセッション','장바구니에 추가한 세션','Sesiones con adición al carrito','Sessions avec ajout au panier','Sitzungen mit Warenkorbzugang','Sessões com adição ao carrinho'],
  [l.checkoutSessions]:['進入結帳的工作階段','Sessions reaching checkout','決済へ進んだセッション','결제 단계에 진입한 세션','Sesiones que llegaron al pago','Sessions ayant atteint le paiement','Sitzungen mit Aufruf der Kasse','Sessões que chegaram ao checkout'],
  [l.completedSessions]:['完成購買的工作階段','Sessions with a purchase','購入を完了したセッション','구매를 완료한 세션','Sesiones con compra','Sessions avec achat','Sitzungen mit Kauf','Sessões com compra'],
  [e.fields]:[
    '請檢查購買路徑欄位。只接受指定的範圍和工作階段數，不接受事件次數。',
    'Check journey fields. Use only the specified filters and distinct session counts. Event counts are not accepted.',
    '経路の項目を確認してください。指定の条件と重複を除いたセッション数のみ入力できます。イベント件数は使えません。',
    '구매 여정 필드를 확인하세요. 지정된 조건과 고유 세션 수만 입력할 수 있습니다. 이벤트 횟수는 사용할 수 없습니다.',
    'Revisa los campos del recorrido. Usa solo los filtros indicados y sesiones únicas. No se admiten recuentos de eventos.',
    'Vérifiez les champs du parcours. Utilisez uniquement les filtres prévus et les sessions distinctes. Les nombres d’événements ne sont pas acceptés.',
    'Felder des Kaufwegs prüfen. Nur die angegebenen Filter und eindeutige Sitzungen sind zulässig. Ereigniszahlen sind ausgeschlossen.',
    'Confira os campos da jornada. Use apenas os filtros indicados e sessões distintas. Contagens de eventos não são aceitas.'
  ],
  [e.counts]:[
    '請填非負整數，每項不得超過到站工作階段總數。略過未知指標。',
    'Use whole session counts from zero to the landing total. Omit unknown metrics.',
    '各件数は 0 から流入セッション総数までの整数で入力し、不明な指標は省略してください。',
    '각 세션 수는 0 이상 전체 방문 세션 이하의 정수로 입력하세요. 알 수 없는 지표는 생략하세요.',
    'Usa enteros entre cero y el total de sesiones de entrada. Omite las métricas desconocidas.',
    'Utilisez des nombres entiers de zéro au total des sessions d’entrée. Omettez les indicateurs inconnus.',
    'Ganze Zahlen zwischen null und der Gesamtzahl der Einstiegssitzungen eingeben. Unbekannte Werte auslassen.',
    'Use números inteiros de zero até o total de sessões de entrada. Omita métricas desconhecidas.'
  ],
  [e.union]:[
    '去重數不得小於任一分項，也不能超過兩項之和。',
    'The unique total must cover each view count and cannot exceed their sum.',
    '重複を除いた合計は各内訳以上で、両者の合計以下である必要があります。',
    '고유 합계는 각 항목의 수 이상이고 두 항목을 더한 값 이하여야 합니다.',
    'El total sin duplicados debe cubrir cada categoría sin superar la suma de ambas.',
    'Le total dédupliqué doit couvrir chaque catégorie sans dépasser leur somme.',
    'Die deduplizierte Anzahl muss mindestens jedem Einzelwert entsprechen und darf deren Summe nicht überschreiten.',
    'O total sem duplicação deve incluir cada categoria e não exceder a soma das duas.'
  ],
  [e.scope]:[
    '請按起迄日期、管道與篩選條件、裝置、到達路徑的順序填寫，以豎線分隔。',
    'Separate the date range, channel and filters, device, and landing path with vertical bars.',
    '期間、チャネルと条件、デバイス、流入先パスの順に縦棒で区切ってください。',
    '기간, 채널 및 필터, 기기, 방문 경로 순으로 세로줄로 구분하세요.',
    'Separa con barras verticales el periodo, el canal y los filtros, el dispositivo y la ruta de entrada.',
    'Séparez par des barres verticales la période, le canal et les filtres, l’appareil et le chemin d’entrée.',
    'Zeitraum, Kanal mit Filtern, Gerät und Einstiegspfad durch senkrechte Striche trennen.',
    'Separe o período, canal e filtros, dispositivo e caminho de entrada com barras verticais.'
  ],
  [e.target]:[
    '單頁須符合完整網址及參數。群組須用包含該頁、以斜線結尾的非根路徑。',
    'Match the exact page URL including parameters. For a group, use a non-root path containing the page and ending in a slash.',
    '単一ページはパラメータを含む URL を一致させてください。グループには対象ページを含む末尾がスラッシュのルート以外のパスを使います。',
    '단일 페이지는 매개변수까지 URL이 같아야 합니다. 그룹은 해당 페이지를 포함하고 슬래시로 끝나는 루트 이외의 경로를 사용하세요.',
    'Incluye los parámetros de la URL exacta. Para un grupo, usa una ruta distinta de la raíz que contenga la página y termine en barra.',
    'Respectez l’URL exacte et ses paramètres. Pour un groupe, utilisez un chemin hors racine contenant la page et finissant par une barre oblique.',
    'Seiten-URL samt Parametern exakt angeben. Für Gruppen einen übergeordneten Pfad mit abschließendem Schrägstrich außerhalb der Wurzel verwenden.',
    'Use a URL exata com parâmetros. Para um grupo, use um caminho fora da raiz que contenha a página e termine em barra.'
  ],
  [r.journeyMissing]:['至少一期缺少購買路徑資料。','Journey data is missing for at least one period.','少なくとも一方の期間に経路データがありません。','한 기간 이상 여정 데이터가 없습니다.','Faltan datos del recorrido en al menos un periodo.','Les données du parcours manquent pour au moins une période.','Für mindestens einen Zeitraum fehlen Daten zum Kaufweg.','Faltam dados da jornada em pelo menos um período.'],
  [r.journeyTarget]:['請使用同一種到達頁類型及相同的單頁或群組。','Use the same landing type and the same page or group.','同じ流入先の種類と同じページまたはグループを使用してください。','방문 유형과 대상 페이지 또는 그룹을 동일하게 맞추세요.','Usa el mismo tipo de entrada y la misma página o grupo.','Utilisez le même type d’entrée et la même page ou le même groupe.','Denselben Einstiegstyp und dieselbe Seite oder Gruppe verwenden.','Use o mesmo tipo de entrada e a mesma página ou grupo.'],
  [r.journeyFilters]:['請保持管道、裝置與其他工作階段篩選條件一致。','Match the channel, device and all other session filters.','チャネル、デバイス、その他の条件を一致させてください。','채널, 기기 및 다른 세션 필터를 동일하게 맞추세요.','Mantén el canal, el dispositivo y los demás filtros de sesión.','Conservez le canal, l’appareil et tous les autres filtres de session.','Kanal, Gerät und alle weiteren Sitzungsfilter abgleichen.','Mantenha o canal, o dispositivo e os demais filtros de sessão.'],
  [r.journeyDates]:['兩期須先後有序、等長且不重疊。','Use two ordered, non-overlapping periods of equal length.','期間は同じ日数で、重ならないよう時系列に並べてください。','길이가 같고 겹치지 않는 두 기간을 시간순으로 입력하세요.','Usa dos periodos ordenados, de igual duración y sin solapamiento.','Utilisez deux périodes successives de même durée et sans chevauchement.','Zwei gleich lange, zeitlich geordnete Zeiträume ohne Überschneidung verwenden.','Use dois períodos na ordem cronológica, de mesma duração e sem sobreposição.'],
  [r.journeyZero]:['至少一期無到站工作階段，無法比較各環節占比。','At least one period had no landing sessions. Stage rates cannot be compared.','流入がない期間があるため、各項目の割合を比較できません。','방문 세션이 없는 기간이 있어 단계별 비율을 비교할 수 없습니다.','Un periodo no tuvo sesiones de entrada. No se pueden comparar las tasas.','Une période n’a aucune session d’entrée. Les taux ne sont pas comparables.','Mindestens ein Zeitraum hat keine Einstiegssitzungen. Anteile sind nicht vergleichbar.','Pelo menos um período não teve sessões de entrada. Não é possível comparar as taxas.'],
  [a.collect_sessions]:[
    '無到站工作階段。核對管道和路徑篩選，再檢查追蹤。','No landing sessions. Check channel and path filters, then verify session tracking.',
    '流入はありません。チャネルとパスの条件、セッション計測を確認してください。','방문 세션이 없습니다. 채널과 경로 필터를 확인한 뒤 세션 추적을 점검하세요.',
    'Sin sesiones de entrada. Revisa el canal y la ruta, luego el seguimiento de sesiones.','Aucune session d’entrée. Vérifiez les filtres de canal et de chemin, puis le suivi des sessions.',
    'Keine Einstiegssitzungen. Kanal- und Pfadfilter prüfen, dann die Sitzungserfassung.','Sem sessões de entrada. Confira os filtros de canal e caminho e depois o rastreamento de sessões.'
  ],
  [a.collect_stages]:[
    '補齊瀏覽商品、加購、結帳與購買的工作階段數。缺失值保留為未測。',
    'Collect sessions with product views, cart additions, checkouts and purchases. Leave missing metrics unmeasured.',
    '商品閲覧、カート追加、決済開始、購入のセッション数を集め、不明な値は未測定のままにします。',
    '상품 조회, 장바구니 추가, 결제 진입과 구매 세션을 수집하세요. 누락된 지표는 미측정으로 남겨 두세요.',
    'Recopila sesiones con vistas de producto, adiciones al carrito, pagos iniciados y compras. Deja sin medir lo desconocido.',
    'Relevez les sessions avec vue de produit, ajout au panier, paiement engagé et achat. Laissez les valeurs manquantes non mesurées.',
    'Sitzungen mit Produktansicht, Warenkorbzugang, Kassenaufruf und Kauf erfassen. Fehlende Werte offenlassen.',
    'Colete sessões com visualização de produto, adição ao carrinho, checkout e compra. Deixe dados ausentes sem medir.'
  ],
  [a.check_events]:[
    '核對事件記錄和快速購買路徑。各環節可能出現在不同工作階段。',
    'Check event tracking and express purchase paths. Stages may occur in separate sessions.',
    'イベント計測とクイック購入を確認します。各段階は別セッションで起こる場合があります。',
    '이벤트 추적과 간편 구매 경로를 확인하세요. 단계별로 세션이 다를 수 있습니다.',
    'Revisa los eventos y la compra rápida. Las etapas pueden ocurrir en sesiones distintas.',
    'Vérifiez le suivi et l’achat express. Les étapes peuvent se produire dans des sessions distinctes.',
    'Ereigniserfassung und Schnellkauf prüfen. Schritte können in getrennten Sitzungen stattfinden.',
    'Confira os eventos e a compra expressa. As etapas podem ocorrer em sessões diferentes.'
  ],
  [a.test_product_links]:[
    '先檢查商品入口。在相關內容旁測試一個商品直達連結，再看商品瀏覽占比與加購工作階段。',
    'Check product discovery first. Test one direct product link beside relevant content. Recheck product view share and sessions with a cart addition.',
    '商品の入口を優先します。関連コンテンツの横で商品への直リンクを 1 件試し、閲覧率とカート追加セッションを再確認します。',
    '상품 진입 경로부터 보세요. 관련 콘텐츠 옆에 상품 직링크 하나를 테스트하고 상품 조회 비율과 장바구니 추가 세션을 다시 확인하세요.',
    'Revisa el acceso al producto. Prueba un enlace directo junto al contenido relevante y vuelve a medir la tasa de vistas y las sesiones con adición al carrito.',
    'Vérifiez l’accès aux produits. Testez un lien direct près du contenu pertinent. Revoyez la part des vues et les sessions avec ajout au panier.',
    'Produktzugang zuerst prüfen. Einen Direktlink neben passenden Inhalten testen. Anteil der Produktansichten und Sitzungen mit Warenkorbzugang erneut prüfen.',
    'Confira o acesso aos produtos. Teste um link direto junto ao conteúdo relevante. Revise a proporção de visualizações e as sessões com adição ao carrinho.'
  ],
  [a.test_cart]:[
    '有商品瀏覽，未記錄加購。分裝置實測選項、庫存及加購按鈕，再核對事件。',
    'Product views were recorded with no cart additions. Test options, stock and the cart button on each device. Verify tracking.',
    '商品閲覧があり、カート追加は記録されていません。端末別に選択肢、在庫、追加ボタンと計測を確認します。',
    '상품 조회는 있지만 장바구니 추가 기록은 없습니다. 기기별로 옵션, 재고, 추가 버튼과 이벤트를 확인하세요.',
    'Hay vistas sin adiciones al carrito. Prueba opciones, stock y botón de compra en cada dispositivo. Verifica los eventos.',
    'Vues de produit sans ajout au panier. Testez les options, le stock et le bouton sur chaque appareil. Vérifiez le suivi.',
    'Produktansichten ohne Warenkorbzugang erfasst. Optionen, Bestand, Warenkorbknopf und Erfassung pro Gerät prüfen.',
    'Houve visualizações sem adição ao carrinho. Teste opções, estoque e botão em cada dispositivo. Confira os eventos.'
  ],
  [a.test_checkout]:[
    '有加購，未記錄進入結帳。檢查購物車費用說明、結帳入口和追蹤。',
    'Cart additions were recorded with no checkout starts. Check fee disclosures, the checkout button and tracking.',
    'カート追加があり、決済開始の記録はありません。料金表示、決済ボタン、計測を確認します。',
    '장바구니 추가는 있지만 결제 진입 기록은 없습니다. 비용 안내, 결제 버튼과 추적을 확인하세요.',
    'Hay adiciones al carrito sin pagos iniciados. Revisa los costes, el botón de pago y el seguimiento.',
    'Ajouts au panier sans début de paiement. Vérifiez les frais affichés, le bouton de paiement et le suivi.',
    'Warenkorbzugänge ohne Kassenaufruf. Kostenhinweise, Kassenknopf und Erfassung prüfen.',
    'Houve adições ao carrinho sem início do checkout. Confira custos, botão de checkout e rastreamento.'
  ],
  [a.test_completion]:[
    '有結帳，未記錄購買。核對付款、配送限制和購買事件。',
    'Checkout starts were recorded with no purchases. Check payment, delivery restrictions and purchase events.',
    '決済開始があり、購入記録はありません。支払い、配送制限、購入イベントを確認します。',
    '결제 진입은 있지만 구매 기록은 없습니다. 결제, 배송 제한과 구매 이벤트를 확인하세요.',
    'Hay pagos iniciados sin compras. Revisa los métodos de pago, las restricciones de envío y los eventos de compra.',
    'Paiements engagés sans achat enregistré. Vérifiez les moyens de paiement, les restrictions de livraison et les événements d’achat.',
    'Kassenaufrufe ohne erfasste Käufe. Zahlungsarten, Lieferbeschränkungen und Kaufereignisse prüfen.',
    'Houve início de checkout sem compras registradas. Confira pagamentos, restrições de entrega e eventos de compra.'
  ],
  [a.repeat_window]:[
    '保留目前版本，依相同篩選條件和等長時段複查。','Keep this version and recheck all stages with identical filters and an equal-length window.',
    '現状を維持し、同じ条件と期間の長さで再確認します。','현재 버전을 유지하고 동일한 필터와 같은 길이의 기간으로 다시 확인하세요.',
    'Mantén la versión y revisa las etapas con los mismos filtros e igual duración.','Conservez cette version et revérifiez les étapes à filtres et durée identiques.',
    'Version beibehalten. Mit gleichen Filtern und gleich langem Zeitraum erneut prüfen.','Mantenha a versão e revise as etapas com filtros e duração iguais.'
  ],
  [n.independent]:[
    '各項占到站工作階段總數，可能重疊。無法推斷先後順序或流失人數。',
    'Each share uses all landing sessions. Sessions may overlap across stages. Order and lost customers cannot be inferred.',
    '分母は全流入セッションです。項目が重複するため、順序や離脱人数は推定できません。',
    '각 비율의 분모는 전체 방문 세션입니다. 단계가 중복될 수 있어 순서나 이탈 인원은 알 수 없습니다.',
    'Cada proporción usa todas las sesiones de entrada. Puede haber solapamiento. No se infiere el orden ni los clientes perdidos.',
    'Chaque taux porte sur toutes les sessions d’entrée. Les étapes peuvent se recouper. On ne peut déduire ni ordre ni nombre de clients perdus.',
    'Nenner sind alle Einstiegssitzungen. Schritte können sich überschneiden. Reihenfolge und Kundenverluste lassen sich nicht ableiten.',
    'Cada taxa usa todas as sessões de entrada. As etapas podem se sobrepor. Não é possível inferir ordem ou clientes perdidos.'
  ],
  [n.discovery]:[
    '若商品瀏覽占比不高於 5% 且無加購，優先排查入口。5% 僅供排序。',
    'With product views at 5% or less and no cart additions, check discovery first. The threshold only sets priority.',
    '商品閲覧率が 5% 以下でカート追加がない場合は入口を先に調べます。5% は優先順位の目安です。',
    '상품 조회 비율이 5% 이하이고 장바구니 추가가 없으면 진입 경로부터 확인하세요. 5%는 우선순위 기준일 뿐입니다.',
    'Con un 5% o menos de vistas y sin adiciones al carrito, revisa primero el acceso. El umbral solo fija prioridades.',
    'À 5% de vues produit ou moins sans ajout au panier, vérifiez d’abord l’accès. Ce seuil sert seulement à classer les vérifications.',
    'Bei höchstens 5% Produktansichten und keinen Warenkorbzugängen zuerst den Zugang prüfen. Der Wert dient nur der Priorisierung.',
    'Com até 5% de visualizações e sem adição ao carrinho, confira o acesso primeiro. O limite só define a prioridade.'
  ],
  [n.sparse]:[
    '到站工作階段不足 30 次。先核對記錄，擴大樣本後再判斷。','Fewer than 30 landing sessions. Verify the records and gather more data before drawing conclusions.',
    '流入は 30 セッション未満です。記録を確認し、データを増やしてから判断します。','방문 세션이 30회 미만입니다. 기록을 확인하고 표본을 늘린 뒤 판단하세요.',
    'Menos de 30 sesiones de entrada. Verifica los registros y amplía la muestra antes de concluir.','Moins de 30 sessions d’entrée. Vérifiez les relevés et élargissez l’échantillon avant de conclure.',
    'Weniger als 30 Einstiegssitzungen. Daten prüfen und vor Schlüssen mehr Beobachtungen sammeln.','Menos de 30 sessões de entrada. Confira os registros e amplie a amostra antes de concluir.'
  ],
  [n.unknown]:['未測','Unmeasured','未測定','미측정','Sin medir','Non mesuré','Nicht gemessen','Não medido']
}
for(const [key,label] of Object.entries(l)){
  if(key.endsWith('Rate'))dictionary[label]=dictionary[l[key.slice(0,-4)]].map(s=>s+' (%)')
}
export default dictionary
