// v1.46.6 (Amber: "this is supposed to be Japanese, so why so much English???"). The menus grew faster than the LOCALIZATION tables in game.js,
// so many labels were plain English in the page. This file holds the rest: English | Japanese | Spanish, one line each. Whatever puts
// text on the page, a line that is still English is swapped here, and swapped back when the language is English again. Names of people, songs and
// credits stay as they are. Story dialogue is separate.
(function () {
  'use strict';
  const ROWS = `
TAG|交代|CAMBIO
Hold it to fill your Kani, the bar under your health.|長押しでカニ（体力の下のゲージ）をためる。|Mantenlo para llenar tu Kani, la barra bajo tu vida.
Spends some Kani on your special move.|カニを使って必殺技を出す。|Gasta algo de Kani en tu movimiento especial.
Your super move. Needs half a bar or more.|超必殺技。ゲージが半分以上必要。|Tu súper movimiento. Necesita media barra o más.
Known Issues|既知の問題|Problemas conocidos
What’s New|更新情報|Novedades
Send Feedback|フィードバックを送る|Enviar comentarios
Privacy|プライバシー|Privacidad
PUBLIC BETA|公開ベータ版|BETA PÚBLICA
Privacy Details|プライバシーについて|Detalles de privacidad
Welcome, playtester!|テストプレイへようこそ！|¡Te damos la bienvenida!
Calamity War is still being built, so expect rough edges. Thank you for helping us find them.|Calamity Warはまだ開発中のため、不具合があるかもしれません。ご協力ありがとうございます。|Calamity War sigue en desarrollo, así que puede tener fallos. Gracias por ayudarnos a encontrarlos.
Help us improve Calamity War by sharing optional gameplay statistics?|Calamity Warをより良くするため、プレイ統計を共有しますか？（任意）|¿Quieres compartir estadísticas de juego opcionales para ayudarnos a mejorar Calamity War?
Share Statistics|共有する|Compartir
No Thanks|共有しない|No, gracias
Let’s Play|プレイする|A jugar
New Features|新機能|Funciones nuevas
Improvements|改善|Mejoras
Fixes|修正|Correcciones
Things we already know about. No need to report these.|すでに把握している問題です。報告の必要はありません。|Ya conocemos estos problemas. No hace falta avisarnos.
What is it about?|内容の種類|¿De qué se trata?
What happened, or what would you change?|何が起きましたか？どう変えたいですか？|¿Qué pasó, o qué cambiarías?
Bug|不具合|Error
Gameplay/Controls|ゲームプレイ・操作|Juego/Controles
Visuals|見た目|Gráficos
Performance|動作の重さ|Rendimiento
Suggestions|提案|Sugerencias
Other|その他|Otro
Please leave out names, emails, addresses, phone numbers and anything else personal. If you’re under 13, ask a parent first.|名前、メール、住所、電話番号などの個人情報は書かないでください。13歳未満の方は、先に保護者に聞いてください。|No incluyas nombres, correos, direcciones, teléfonos ni otros datos personales. Si tienes menos de 13 años, pregunta antes a tu padre, madre o tutor.
Write a few words first.|先に内容を書いてください。|Escribe algo primero.
Sending…|送信中…|Enviando…
Got it. Thank you!|届きました。ありがとうございます！|Recibido. ¡Gracias!
You’re offline. Your message is still here; send it when you’re back online.|オフラインです。文章は残っています。接続が戻ったら送信してください。|No tienes conexión. Tu mensaje sigue aquí; envíalo cuando vuelvas a conectarte.
That’s a lot of messages at once. Wait a minute, then try again. Your message is still here.|短時間に送りすぎです。1分ほど待ってからお試しください。文章は残っています。|Son muchos mensajes seguidos. Espera un minuto y vuelve a intentarlo. Tu mensaje sigue aquí.
That didn’t send. Your message is still here; try again in a moment.|送信できませんでした。文章は残っています。少し待ってからお試しください。|No se pudo enviar. Tu mensaje sigue aquí; vuelve a intentarlo en un momento.
Share gameplay statistics:|プレイ統計の共有：|Compartir estadísticas de juego:
Turn On|オンにする|Activar
Turn Off|オフにする|Desactivar
SETTINGS|設定|AJUSTES
GAMEPLAY|ゲームプレイ|JUEGO
CONTROLS|操作|CONTROLES
AUDIO|サウンド|SONIDO
VIDEO|映像|VÍDEO
ACCESSIBILITY|アクセシビリティ|ACCESIBILIDAD
BACK|戻る|ATRÁS
← BACK|← 戻る|← ATRÁS
ROUNDS|ラウンド|ASALTOS
Round Time|制限時間|Tiempo por asalto
Round time:|制限時間：|Tiempo por asalto:
Health Bars|体力ゲージ|Barras de vida
MATCH|試合|COMBATE
Handicap|ハンデ|Ventaja
Language|言語|Idioma
Battle Mode Rounds|バトルモードのラウンド数|Asaltos del Modo Batalla
Total rounds in a match. Best of 3 = win 2 rounds.|1試合のラウンド数。3本勝負なら2本先取。|Asaltos totales por combate. Al mejor de 3 = ganar 2 asaltos.
KEYBOARD|キーボード|TECLADO
Fights|バトル|Combates
Choose fight keys|バトルのキー配置|Elegir teclas de combate
1 player keys|1人用のキー|Teclas para 1 jugador
2 player keys|2人用のキー|Teclas para 2 jugadores
VOLUME|音量|VOLUMEN
Game Volume|ゲーム音量|Volumen del juego
SOUND|サウンド|SONIDO
Mute Menu Sounds|メニュー音をオフ|Silenciar sonidos del menú
Announcer Voice|アナウンサーの声|Voz del presentador
Fight music (Battle Mode and versus fights)|バトルBGM（バトルモードと対戦）|Música de combate (Modo Batalla y versus)
Shuffle all 17|全17曲シャッフル|Las 17 al azar
GRAPHICS|グラフィック|GRÁFICOS
3D Fight Engine|3Dバトルエンジン|Motor de combate 3D
Graphics Quality|画質|Calidad gráfica
Auto (adjusts to your computer)|自動（端末に合わせて調整）|Automática (se ajusta a tu equipo)
Lowest (older computers)|最低（古いパソコン向け）|Mínima (equipos antiguos)
Low|低|Baja
Medium|中|Media
High|高|Alta
Frame rate|フレームレート|Fotogramas
60 FPS (desktop)|60 FPS（パソコン向け）|60 FPS (ordenador)
30 FPS (performance preset)|30 FPS（軽量設定）|30 FPS (rendimiento)
Character Physics|髪と服の揺れ|Física de pelo y ropa
Subtle|控えめ|Sutil
Full|フル|Completa
Gentle Camera (less shake and zoom)|やさしいカメラ（揺れとズームを抑える）|Cámara suave (menos temblor y zoom)
Blood Effects|流血表現|Efectos de sangre
Stadium Audience|会場の観客|Público del estadio
Unlock All Transformations (testing)|変身をすべて解放（テスト用）|Desbloquear todas las transformaciones (pruebas)
EXPERIMENTAL|試験機能|EXPERIMENTAL
Turnaround Models (Rai, Nico)|設定画モデル（Rai、Nico）|Modelos de referencia (Rai, Nico)
ASSISTS|アシスト|AYUDAS
Story Assist Hints|ストーリーのヒント表示|Pistas en la historia
Show Hitboxes|当たり判定を表示|Mostrar zonas de impacto
Confirm|決定|Confirmar
On|オン|Sí
Off|オフ|No
ON|オン|SÍ
OFF|オフ|NO
Easy|かんたん|Fácil
Normal|ふつう|Normal
Hard|むずかしい|Difícil
Extreme|エクストリーム|Extremo
EASY|かんたん|FÁCIL
NORMAL|ふつう|NORMAL
HARD|むずかしい|DIFÍCIL
EXTREME|エクストリーム|EXTREMO
Crazy ahh mf|イカれたヤツ|Nivel de locos
CRAZY AHH MF|イカれたヤツ|NIVEL DE LOCOS
BATTLE MODE|バトルモード|MODO BATALLA
SET UP YOUR MATCH. ANY COMBINATION. ANY CALAMITY.|試合を組もう。組み合わせは自由。どんな災厄も思いのまま。|PREPARA TU COMBATE. CUALQUIER COMBINACIÓN. CUALQUIER CALAMIDAD.
🌐 PLAY A FRIEND ONLINE|🌐 友だちとオンライン対戦|🌐 JUGAR CON UN AMIGO EN LÍNEA
🌐 Online|🌐 オンライン|🌐 En línea
BATTLE TYPE|バトル形式|TIPO DE COMBATE
Single fighter or a team of up to three.|1人、または最大3人のチーム。|Un luchador o un equipo de hasta tres.
SINGLE|シングル|INDIVIDUAL
TEAM|チーム|EQUIPO
PLAYER 1 TEAM SIZE|プレイヤー1の人数|EQUIPO DEL JUGADOR 1
Number of fighters on your team.|自分のチームの人数。|Número de luchadores de tu equipo.
PLAYER 2 TEAM SIZE|プレイヤー2の人数|EQUIPO DEL JUGADOR 2
Number of fighters on the opposing team.|相手チームの人数。|Número de luchadores del equipo rival.
PLAYER 1 CONTROL|プレイヤー1の操作|CONTROL DEL JUGADOR 1
Who controls Player 1's team.|プレイヤー1のチームを操作するのは？|Quién controla el equipo del jugador 1.
PLAYER 2 CONTROL|プレイヤー2の操作|CONTROL DEL JUGADOR 2
Who controls Player 2's team.|プレイヤー2のチームを操作するのは？|Quién controla el equipo del jugador 2.
PLAYER|プレイヤー|JUGADOR
ONLINE|オンライン|EN LÍNEA
CPU DIFFICULTY|CPUの強さ|DIFICULTAD DE LA CPU
How hard the CPU fights.|CPUの手ごわさ。|Lo duro que pelea la CPU.
RANDOMIZE MATCH|おまかせ対戦|COMBATE AL AZAR
Randomly pick fighters for both teams.|両チームのキャラをランダムに選ぶ。|Elige luchadores al azar para ambos equipos.
◆ TIP: YOU CAN CHANGE YOUR TEAM AND CONTROL SETTINGS AT ANY TIME BEFORE THE MATCH BEGINS. ◆|◆ ヒント：チームと操作の設定は、試合が始まるまでいつでも変更できます。 ◆|◆ CONSEJO: PUEDES CAMBIAR TU EQUIPO Y LOS CONTROLES EN CUALQUIER MOMENTO ANTES DEL COMBATE. ◆
CONTINUE →|次へ →|CONTINUAR →
CPU vs CPU|CPU 対 CPU|CPU contra CPU
Local multiplayer battle with both Player 1 and Player 2 selectable.|1台で2人対戦。両方のキャラを選べます。|Batalla local: ambos jugadores eligen luchador.
1v1 Single|1対1 シングル|1 contra 1
2v2 Team|2対2 チーム|2 contra 2
3v3 Team|3対3 チーム|3 contra 3
Custom 1–3|カスタム 1〜3人|Personalizado 1–3
1V1 SINGLE BATTLE|1対1 シングルバトル|COMBATE 1 CONTRA 1
2V2 TEAM BATTLE|2対2 チームバトル|COMBATE 2 CONTRA 2
3V3 TEAM BATTLE|3対3 チームバトル|COMBATE 3 CONTRA 3
← Battle Setup|← バトル設定|← Preparar batalla
← Main Menu|← メインメニュー|← Menú principal
Continue to Battle Stage|ステージ選択へ|Elegir escenario
PLAYER 1|プレイヤー1|JUGADOR 1
PLAYER 2|プレイヤー2|JUGADOR 2
Player 1|プレイヤー1|Jugador 1
Player 2|プレイヤー2|Jugador 2
PLAYER 1 TEAM|プレイヤー1のチーム|EQUIPO DEL JUGADOR 1
PLAYER 2 TEAM|プレイヤー2のチーム|EQUIPO DEL JUGADOR 2
Pick Player 1|プレイヤー1を選択|Elige al jugador 1
Pick Player 2|プレイヤー2を選択|Elige al jugador 2
Select Player 1 on the left and Player 2 on the right.|左でプレイヤー1、右でプレイヤー2を選択。|Elige al jugador 1 a la izquierda y al jugador 2 a la derecha.
Player 2 Preview|プレイヤー2のプレビュー|Vista previa del jugador 2
Select Player 2 on this side.|こちら側でプレイヤー2を選択。|Elige aquí al jugador 2.
Click this side to pick Player 1.|タップしてプレイヤー1を選択。|Toca este lado para elegir al jugador 1.
🔒 CLEAR A STORY MODE FIGHT WITH THEM ON YOUR SIDE|🔒 このキャラを味方にしてストーリーのバトルに勝つと解放|🔒 GANA UN COMBATE DE LA HISTORIA CON ESTE PERSONAJE EN TU BANDO
TOURNAMENT — SELECT YOUR FIGHTER|トーナメント — キャラクター選択|TORNEO — ELIGE A TU LUCHADOR
4 rounds · best 2 of 3 · one tournament ring|4回戦 · 3本勝負 · 舞台はひとつ|4 rondas · al mejor de 3 · un solo ring
ACTIVE|選択中|ACTIVO
Choose Tournament|トーナメントへ|Elegir torneo
Opponents are drawn at random|対戦相手は抽選で決定|Los rivales se eligen al azar
Selecting training fighter 1|トレーニングするキャラを選択|Elige al luchador para entrenar
RANDOM SLOT|ランダム枠|PUESTO AL AZAR
RANDOM|ランダム|AL AZAR
AI PICK|おまかせ|ELIGE LA IA
Training Opponent|練習相手|Rival de entrenamiento
Opponent|相手|Rival
OPPONENT|相手|RIVAL
Ninja|忍者|Ninja
Stationary|動かない人形|Inmóvil
Action|動き|Acción
Idle|待機|Quieto
Block|ガード|Bloquear
CPU Mode|CPUモード|Modo CPU
RANDOM STAGE|ランダムステージ|ESCENARIO AL AZAR
Random Stage|ランダムステージ|Escenario al azar
BATTLE STAGE|バトルステージ|ESCENARIO
STAGE LOCKED|ステージ決定|ESCENARIO ELEGIDO
HONOR IS NOT GIVEN. IT IS EARNED IN WAR.|名誉は与えられるものではない。戦いで勝ち取るものだ。|EL HONOR NO SE REGALA. SE GANA EN LA GUERRA.
ROT L|左へ|IZQ.
ROT R|右へ|DER.
RAND|ランダム|AZAR
CONFIRM|決定|CONFIRMAR
FIGHT HERE|ここで戦う|PELEAR AQUÍ
Choose a gallery section.|見たいギャラリーを選んでください。|Elige una sección de la galería.
Arrow Keys + Enter to navigate · Tab to switch sides|矢印キーとEnterで操作 · Tabで左右切り替え|Flechas y Enter para moverte · Tab para cambiar de lado
Play offline|オフラインで遊ぶ|Jugar sin conexión
Put Calamity War on this device so it runs without internet.|この端末に Calamity War を保存すると、ネットなしで遊べます。|Guarda Calamity War en este dispositivo para jugar sin internet.
1 · Install|1 · インストール|1 · Instalar
Install|インストール|Instalar
Open your browser's menu and choose "Install" or "Add to Home Screen". Chrome and Edge also show an install icon in the address bar. If the game is already installed, open it from its own icon.|ブラウザのメニューから「インストール」または「ホーム画面に追加」を選んでください。Chrome と Edge ではアドレスバーにもアイコンが出ます。インストール済みなら、そのアイコンから起動できます。|Abre el menú del navegador y elige "Instalar" o "Añadir a pantalla de inicio". Chrome y Edge también muestran un icono en la barra de direcciones. Si ya está instalado, ábrelo desde su icono.
2 · Save for offline|2 · オフライン用に保存|2 · Guardar para jugar sin conexión
Save for offline|オフライン用に保存|Guardar para jugar sin conexión
Saves the whole game in this browser. After that it starts and plays with no internet. Online matches still need a connection.|ゲーム全体をこのブラウザに保存します。その後はネットなしで起動して遊べます。オンライン対戦には接続が必要です。|Guarda todo el juego en este navegador. Después funciona sin internet. Las partidas en línea sí necesitan conexión.
Also save the classic 2D sprites. Only needed if you turn the 3D fight engine off.|旧2Dスプライトも保存する。3Dバトルエンジンをオフにする場合だけ必要です。|Guardar también los sprites 2D clásicos. Solo hace falta si desactivas el motor 3D.
Not saved on this device yet.|この端末にはまだ保存されていません。|Aún no está guardado en este dispositivo.
Pause|一時停止|Pausa
Check for updates|更新を確認|Buscar actualizaciones
Remove offline copy|保存したデータを削除|Borrar la copia guardada
MINI GAMES|ミニゲーム|MINIJUEGOS
Calamity Dance Studio|カラミティ・ダンススタジオ|Estudio de Baile Calamity
Freestyle|フリースタイル|Estilo libre
FREESTYLE|フリースタイル|ESTILO LIBRE
Dance Battle|ダンスバトル|Batalla de baile
← Dance Studio|← ダンススタジオ|← Estudio de baile
1 · Dancer|1 · ダンサー|1 · Bailarín
2 · Stage|2 · ステージ|2 · Escenario
3 · Music|3 · 音楽|3 · Música
1 Player|1人|1 jugador
2 Players · Versus|2人 · 対戦|2 jugadores · Versus
Play my own song file|自分の曲ファイルを使う|Usar mi propia canción
Clean call-outs (hides the bleeped lines)|掛け声をひかえめに（伏せ字のセリフを隠す）|Frases limpias (oculta las censuradas)
⌨ Keys & speed|⌨ キーとスピード|⌨ Teclas y velocidad
♪ Chart this song|♪ この曲の譜面を作る|♪ Crear pasos para esta canción
Start Dancing|ダンス開始|A bailar
Pick a sport.|スポーツを選んでください。|Elige un deporte.
Announcer voice|アナウンサーの声|Voz del presentador
CALAMITY SPORTS|カラミティスポーツ|CALAMITY SPORTS
Basketball|バスケットボール|Baloncesto
CROWD|観客|PÚBLICO
TEAM COLOURS|チームカラー|COLORES DE EQUIPO
POWERS|超能力|PODERES
Play|プレイ|Jugar
← Calamity Sports|← カラミティスポーツ|← Calamity Sports
ONLINE VERSUS · PEER TO PEER|オンライン対戦 · 直接通信|VERSUS EN LÍNEA · CONEXIÓN DIRECTA
Online Battle|オンラインバトル|Batalla en línea
Play against a friend anywhere. One of you creates a room and sends the 5-letter code; the other joins with it. Teams can be any size: 1v1, 2v2, 3v3, or uneven like 1v3.|離れた友だちと対戦できます。1人が部屋を作って5文字のコードを送り、もう1人がそのコードで参加します。1対1、2対2、3対3はもちろん、1対3でもOK。|Juega contra un amigo desde cualquier lugar. Uno crea la sala y envía el código de 5 letras; el otro entra con él. Equipos de cualquier tamaño: 1v1, 2v2, 3v3 o desiguales como 1v3.
Create Room|部屋を作る|Crear sala
or|または|o
Join Room|部屋に入る|Entrar en la sala
Room code:|部屋コード：|Código de la sala:
Send invite|招待を送る|Enviar invitación
Copy link|リンクをコピー|Copiar enlace
Close room|部屋を閉じる|Cerrar sala
YOU|あなた|TÚ
Team size:|チームの人数：|Tamaño del equipo:
Stage:|ステージ：|Escenario:
The host picks the stage and round time.|ステージと制限時間は部屋を作った人が決めます。|El anfitrión elige el escenario y el tiempo.
Ready|準備OK|Listo
Start Fight|バトル開始|Empezar combate
Leave Room|退出する|Salir de la sala
CODE|コード|CÓDIGO
Empty Slot|空きスロット|Ranura vacía
No save data yet.|セーブデータはありません。|Aún no hay datos guardados.
Choose Save Current to store progress here.|「現在の進行を保存」でここに記録します。|Elige Guardar para guardar aquí tu progreso.
Save Current|現在の進行を保存|Guardar
Load|ロード|Cargar
Delete|削除|Borrar
STORY FIGHT|ストーリーバトル|COMBATE DE LA HISTORIA
AMBUSHER|刺客|EMBOSCADOR
PLAYER 1 WINS|プレイヤー1の勝利|GANA EL JUGADOR 1
PLAYER 2 WINS|プレイヤー2の勝利|GANA EL JUGADOR 2
continueStory|ストーリーを続ける|Continuar la historia
Press P or Escape to resume. Settings and move list are available here without leaving the fight.|PキーかEscで再開。設定と技表は、バトルを抜けずにここから開けます。|Pulsa P o Escape para seguir. Aquí puedes abrir los ajustes y la lista de movimientos sin salir del combate.
Pause:|ポーズ：|Pausa:
Exit|終了|Salir
Original Manga, Story & Characters|原作漫画・ストーリー・キャラクター|Manga original, historia y personajes
Game Development · Creative Direction · Production · Playtesting|ゲーム開発・クリエイティブディレクション・制作・テストプレイ|Desarrollo · Dirección creativa · Producción · Pruebas
Music|音楽|Música
Animation library|アニメーション素材|Biblioteca de animación
Art and production assistance|アートと制作の補助|Apoyo de arte y producción
Engineering and integration assistance|開発と組み込みの補助|Apoyo de ingeniería e integración
3D character models|3Dキャラクターモデル|Modelos 3D de los personajes
Tennis strokes|テニスの動き|Golpes de tenis
Recommendation Mission → Fortress Rescue → Badge Trials Opening.|推薦任務 → 要塞救出 → バッジ試験の幕開け。|Misión de recomendación → Rescate en la fortaleza → Inicio de las Pruebas de Insignia.
FULL RUN|通しプレイ|HISTORIA COMPLETA
Start Full Story|ストーリーを最初から|Empezar la historia completa
Play from Mission 0 (the Kekkushin prologue) through Mission 22, the Badge Trials soccer match.|ミッション0（Kekkushinのプロローグ）から、ミッション22「バッジ試験のサッカー」まで通して遊びます。|Juega desde la Misión 0 (el prólogo de los Kekkushin) hasta la Misión 22, el partido de fútbol de las Pruebas de Insignia.
Current canon build: through the Badge Trials opening, ending where Akila leads the crew toward the next phase entrance — now treated as hidden-power foreshadowing.|現在の収録範囲：バッジ試験の序盤まで。Akilaが仲間を次の段階の入口へ導くところで終わります。|Versión actual: hasta el inicio de las Pruebas de Insignia, cuando Akila guía al grupo hacia la entrada de la siguiente fase.
PROLOGUE|プロローグ|PRÓLOGO
Mission 0: Prologue|ミッション0：プロローグ|Misión 0: Prólogo
Every scene and fight of the arc, in order.|この章のシーンとバトルを順番にすべてプレイ。|Todas las escenas y combates del arco, en orden.
First Lesson|最初の教え|Primera lección
Surrounded|包囲|Rodeados
Arc 1: Recommendation Mission|第1章：推薦任務|Arco 1: Misión de recomendación
Baraka’s Sword|バラカの剣|La espada de Baraka
Trash Master|ゴミ師匠|Maestro basura
Show Me What You’ve Got|実力を見せてみろ|Muéstrame lo que tienes
Twenty-Six|26人|Veintiséis
On Par|互角|A la par
Curious Fortress|謎めいた要塞|Fortaleza curiosa
Nico vs the Kekkushin|Nico 対 Kekkushin|Nico contra los Kekkushin
Nico vs Roger|Nico 対 Roger|Nico contra Roger
Technique in the Clutch|土壇場の技|Técnica en el momento clave
Durga’s Breath|ドゥルガーの息吹|El aliento de Durga
Top Floor Battle|最上階の戦い|Batalla en el último piso
An Unexpected Transformation|予期せぬ変身|Una transformación inesperada
The Difference in Power|力の差|La diferencia de poder
Arc 1.5: 105 Days in Kemt|第1.5章：ケムトでの105日|Arco 1.5: 105 días en Kemt
Tag|鬼ごっこ|La traes
Training with Mahje|Mahjeとの修行|Entrenamiento con Mahje
Training with Machai|Machaiとの修行|Entrenamiento con Machai
Training with Adrian|Adrianとの修行|Entrenamiento con Adrian
Catch Me If You Can|捕まえてごらん|Atrápame si puedes
The Final Test|最終試験|La prueba final
Arc 2: Badge Trials|第2章：バッジ試験|Arco 2: Pruebas de Insignia
Rai vs Shinichi Ten’no|Rai 対 Shinichi Ten’no|Rai contra Shinichi Ten’no
Round of 16|ベスト16|Octavos de final
Quarterfinal|準々決勝|Cuartos de final
Semifinal|準決勝|Semifinal
Final|決勝|Final
Champion|優勝|Campeón
wins the tournament|大会優勝|gana el torneo
Fight|戦う|Pelear
Quit|やめる|Salir
Main Menu|メインメニュー|Menú principal
Easy · Best of 3. A ring out loses the match.|かんたん・2本先取。リングアウトで負け。|Fácil · Al mejor de 3. Salir del ring pierde el combate.
Normal · Best of 3. A ring out loses the match.|ふつう・2本先取。リングアウトで負け。|Normal · Al mejor de 3. Salir del ring pierde el combate.
Hard · Best of 3. A ring out loses the match.|むずかしい・2本先取。リングアウトで負け。|Difícil · Al mejor de 3. Salir del ring pierde el combate.
EXTREME · Best of 3. A ring out loses the match.|EXTREME・2本先取。リングアウトで負け。|EXTREME · Al mejor de 3. Salir del ring pierde el combate.
Light and Void|光と虚無|Luz y vacío
Diego and Mani vs the Ambushers|DiegoとMani 対 刺客たち|Diego y Mani contra los emboscadores
Nico and Michelle vs the Ambushers|NicoとMichelle 対 刺客たち|Nico y Michelle contra los emboscadores
Nico vs Diastre|Nico 対 Diastre|Nico contra Diastre
Rai vs Diego|Rai 対 Diego|Rai contra Diego
Rai vs Diego II|Rai 対 Diego II|Rai contra Diego II
Rai and Diego vs Danpen|RaiとDiego 対 Danpen|Rai y Diego contra Danpen
Counterstrike|反撃|Contraataque
Clash of Wills|意志の激突|Choque de voluntades
The Storm|嵐|La tormenta
Fire and Steel|炎と鋼|Fuego y acero
Athletic Trials: Soccer|競技試験：サッカー|Pruebas atléticas: Fútbol
CURRENT END|ここまで|FINAL ACTUAL
To Be Continued|つづく|Continuará
Phase 2 goes on: tennis and basketball are still to come in Aaron’s next chapters.|第2段階はまだ続く。テニスとバスケはAaronの次の章で。|La fase 2 continúa: el tenis y el baloncesto llegarán en los próximos capítulos de Aaron.
The Explosion|爆発|La explosión
FORTRESS GUARD|要塞の番兵|GUARDIA DE LA FORTALEZA
Moonlit Forest Path|月夜の森の道|Sendero del bosque a la luz de la luna
Moonlit Forest Ruins|月夜の森の遺跡|Ruinas del bosque a la luz de la luna
Mystical Stone Ruins|神秘の石の遺跡|Ruinas místicas de piedra
Southern Ridge Gate|南の尾根の門|Puerta de la cresta sur
Valore Nightmare Forest|ヴァローレの悪夢の森|Bosque de pesadilla de Valore
Stone Wall Labyrinth|石壁の迷宮|Laberinto de muros de piedra
Terra Registration Plaza|テラ登録広場|Plaza de inscripción de Terra
Badge Trials Tournament Stage|バッジ試験の舞台|Ring de las Pruebas de Insignia
Kemt Academy Courtyard|ケムト学院の中庭|Patio de la Academia Kemt
Hovercraft Sky Deck|空中艇の甲板|Cubierta del aerodeslizador
Dark Esplanade|闇の遊歩道|Explanada oscura
Fortress Courtyard|要塞の中庭|Patio de la fortaleza
Purple Torch Hall|紫炎の大広間|Salón de las antorchas púrpura
Kekku Experiment Lab|Kekku実験室|Laboratorio Kekku
Ruined Laboratory Arena|崩壊した研究所|Laboratorio en ruinas
Hidden Mountain Village|山の隠れ里|Aldea oculta de la montaña
Malachai Manor Ruins|マラカイ邸の廃墟|Ruinas de la mansión Malachai
Badge Trials Final Arena|バッジ試験の決勝会場|Arena final de las Pruebas de Insignia
Umoya Road|ウモヤ街道|Camino de Umoya
Fortress Prisoner Wing|要塞の牢獄棟|Ala de prisioneros de la fortaleza
Fortress Hall Collapse|崩れゆく要塞の広間|Derrumbe del salón de la fortaleza
Fortress Roof|要塞の屋上|Azotea de la fortaleza
Aries City Aftermath|戦火のあとのアリエス市街|Ciudad de Aries tras el desastre
Kemt Training Grounds|ケムト修練場|Campo de entrenamiento de Kemt
Forest Trial|森の試練|Prueba del bosque
Labyrinth Woods|迷いの森|Bosque laberinto
Ancient Labyrinth|古代の迷宮|Laberinto antiguo
Badge Trials|バッジ試験|Pruebas de Insignia
Fear Monger|恐怖を操る者|Sembrador de miedo
Tournament City|大会の街|Ciudad del torneo
Training Grounds|修練場|Campo de entrenamiento
Airship Route|飛行艇の航路|Ruta aérea
Inner World|内なる世界|Mundo interior
Fortress|要塞|Fortaleza
Fortress Interior|要塞内部|Interior de la fortaleza
Memory of Blood|血の記憶|Memoria de sangre
Destroyed Lab|壊れた研究所|Laboratorio destruido
Refuge|隠れ家|Refugio
Origin|原点|Origen
Zenith Tournament|頂上決戦|Torneo Cénit
Recommendation Mission|推薦任務|Misión de recomendación
Dammo’s Fortress|Dammoの要塞|Fortaleza de Dammo
Aries Kingdom|アリエス王国|Reino de Aries
105 Days|105日|105 días
Clean night-forest arena for early story fights.|物語の序盤を飾る、静かな夜の森。|Bosque nocturno de los primeros combates de la historia.
Ancient forest ruins under the full moon.|満月に照らされた、森の古代遺跡。|Antiguas ruinas del bosque bajo la luna llena.
Moonlit runes, ruined walls, and a clean center lane for duels.|月明かりのルーン、崩れた壁、決闘にふさわしい中央の道。|Runas a la luz de la luna, muros en ruinas y espacio para el duelo.
A mountain path beneath the moon, leading toward the next phase.|次の段階へ続く、月下の山道。|Un sendero de montaña bajo la luna, camino de la siguiente fase.
Corrupted red forest for Diastre and nightmare battles.|Diastreと悪夢の戦いが待つ、赤く穢れた森。|Bosque rojo y corrupto de Diastre y las pesadillas.
Blue-lit corridor arena with wind banners.|青い光に照らされ、旗がはためく回廊。|Corredor de luz azul con estandartes al viento.
The bright city plaza where the Badge Trials begin.|バッジ試験が始まる、明るい街の広場。|La luminosa plaza donde empiezan las Pruebas de Insignia.
The raised stone ring in Terra where the Badge Trials are fought, with the whole city watching.|街じゅうが見守る、テラの石の舞台。バッジ試験の戦場。|El ring de piedra de Terra donde se disputan las Pruebas de Insignia ante toda la ciudad.
Daylight practice arena with weapon racks and target posts.|武器立てと標的が並ぶ、昼の練習場。|Campo de prácticas de día, con armas y blancos.
Sunset deck battle high above the clouds.|雲の上、夕焼けの甲板での戦い。|Combate al atardecer sobre las nubes.
Diego’s chained nightmare realm made into a battle arena.|鎖に縛られたDiegoの悪夢の世界。|El reino de pesadilla y cadenas de Diego.
Exterior fortress fight space.|要塞の外にひらけた戦場。|El exterior de la fortaleza.
Interior hall for rescue and handler fights.|救出戦の舞台となる要塞の広間。|El salón interior del rescate.
Chains, machines, and purple electric arcs.|鎖、機械、そして紫の電光。|Cadenas, máquinas y arcos eléctricos púrpura.
The aftermath of experiments and rebellion.|実験と反乱が残した爪痕。|Lo que dejaron los experimentos y la rebelión.
Warm village at twilight beneath the mountains.|山のふもと、たそがれのあたたかな村。|Una cálida aldea al anochecer bajo las montañas.
The ruined training grounds where Rai’s path begins.|Raiの道が始まる、荒れ果てた修練場。|El campo de entrenamiento en ruinas donde empieza el camino de Rai.
The packed dome arena where the Badge Trials final tournament is decided.|バッジ試験の決勝が行われる、超満員のドーム。|El domo abarrotado donde se decide el torneo final.
The daylight forest road where Rai and Nico first clash.|RaiとNicoが初めてぶつかる、昼の森の街道。|El camino del bosque donde Rai y Nico chocan por primera vez.
Chandelier-lit hall of Dammo’s fortress where Nico faces Roger.|NicoがRogerと対峙する、シャンデリアの灯る広間。|El salón con candelabros donde Nico se enfrenta a Roger.
Purple Torch Hall breaking apart around the transformed Dammo.|変身したDammoのまわりで崩れていく紫炎の大広間。|El salón se derrumba alrededor de Dammo transformado.
Rain, purple torches and lightning on top of Dammo’s fortress, where Rai fights him.|雨と紫の炎と稲妻。RaiがDammoと戦う要塞の屋上。|Lluvia, antorchas púrpura y rayos en la azotea donde Rai se enfrenta a Dammo.
A night street in the Aries Kingdom, still smoking from the collapse.|崩壊の煙がまだ残る、アリエス王国の夜の通り。|Una calle nocturna del Reino de Aries, aún humeante tras el derrumbe.
The mountain training yard where Raijin, Mahje and Shanti push the boys.|Raijin、Mahje、Shantiが少年たちを鍛え抜く、山の修練場。|El patio de montaña donde Raijin, Mahje y Shanti ponen a prueba a los chicos.
Canon|原作|Canon
CANON|原作|CANON
Crimson|クリムゾン|Carmesí
Forest|フォレスト|Bosque
Royal|ロイヤル|Real
Ember|エンバー|Brasa
Snow|スノー|Nieve
Teal|ティール|Turquesa
Gold|ゴールド|Oro
2D cutout|2Dイラスト|Recorte 2D
Attack|攻撃|Ataque
Speed|スピード|Velocidad
Defense|防御|Defensa
Technique|テクニック|Técnica
Power|パワー|Poder
Random|ランダム|Al azar
Back|戻る|Atrás
Use Battle Mode for full P1/P2 setup.|2人分の設定はバトルモードで。|Usa el Modo Batalla para configurar a ambos jugadores.
🔒 WIN A MATCH IN BASKETBALL, TENNIS AND SOCCER|🔒 バスケ、テニス、サッカーで1勝ずつすると解放|🔒 GANA UN PARTIDO DE BALONCESTO, TENIS Y FÚTBOL
🔒 WIN THE DANCE BATTLE WITH 5 DIFFERENT CHARACTERS|🔒 5人の違うキャラでダンスバトルに勝つと解放|🔒 GANA LA BATALLA DE BAILE CON 5 PERSONAJES DISTINTOS
A/D move · W jump · J light · K heavy · L special · S guard|A/D 移動 · W ジャンプ · J 弱 · K 強 · L 必殺 · S ガード|A/D mover · W saltar · J rápido · K fuerte · L especial · S bloquear
←/→ move · ↑ jump · 1 light · 2 heavy · 3 special · ↓ guard|←/→ 移動 · ↑ ジャンプ · 1 弱 · 2 強 · 3 必殺 · ↓ ガード|←/→ mover · ↑ saltar · 1 rápido · 2 fuerte · 3 especial · ↓ bloquear`;
  const D = { ja: new Map(), es: new Map() };
  for (const l of ROWS.split('\n')) { const p = l.split('|'); if (p.length === 3) { D.ja.set(p[0], p[1]); D.es.set(p[0], p[2]); } }
  const find = (L, s) => { const M = D[L]; return M.get(s) || M.get(s.replace(/'/g, '’')) || (/^[^a-z]+$/.test(s) && lower(L).get(s)) || null; };
  const low = {}; const lower = L => low[L] || (low[L] = new Map([...D[L]].map(([k, v]) => [k.toUpperCase(), L === 'es' ? v.toUpperCase() : v])));
  const J = (L, ja, es) => L === 'ja' ? ja : es, part = (L, s) => find(L, s) || s;
  const names = (L, s) => s.split(' & ').map(x => part(L, x)).join(L === 'ja' ? '＆' : ' y ');
  // labels with a number or a name in them
  const PAT = [
    [/^OUTFIT (\d+\/\d+) · (.+)$/i, (L, m) => `${J(L, '衣装', 'ATUENDO ')}${m[1]} · ${part(L, m[2])}`],
    [/^COLOR (\d+) · (.+)$/i, (L, m) => `${J(L, 'カラー', 'COLOR ')}${m[1]} · ${part(L, m[2])}`],
    [/^COLOR (\d+)$/i, (L, m) => J(L, 'カラー', 'COLOR ') + m[1]],
    [/^Selecting slot (\d+)\.$/, (L, m) => J(L, `スロット${m[1]}を選択中。`, `Eligiendo el puesto ${m[1]}.`)],
    [/^Selecting training fighter (\d+)$/, L => J(L, 'トレーニングするキャラを選択', 'Elige al luchador para entrenar')],
    [/^PICK (.+)$/, (L, m) => J(L, `選択：${m[1]}`, `ELIGE: ${m[1]}`)],
    [/^SLOT (\d+)$/i, (L, m) => J(L, `スロット${m[1]}`, `RANURA ${m[1]}`)],
    [/^(MISSION|CHAPTER|ARC) ([\d.]+)$/i, (L, m) => { const k = m[1].toUpperCase(); return k === 'MISSION' ? J(L, `ミッション${m[2]}`, `MISIÓN ${m[2]}`) : k === 'ARC' ? J(L, `第${m[2]}章`, `ARCO ${m[2]}`) : J(L, `第${m[2]}話`, `CAPÍTULO ${m[2]}`); }],
    [/^(\d+)\. (.+)$/, (L, m) => { const x = find(L, m[2]); return x && `${m[1]}. ${x}`; }],
    [/^You play (.+?) · vs (.+?) · (.+)$/, (L, m) => J(L, `使用キャラ：${names(L, m[1])} · 相手：${names(L, m[2])} · ${part(L, m[3])}`, `Juegas con ${names(L, m[1])} · contra ${names(L, m[2])} · ${part(L, m[3])}`)],
    [/^(\d)v(\d) (?:TEAM|SINGLE) BATTLE$/i, (L, m) => J(L, `${m[1]}対${m[2]} バトル`, `COMBATE ${m[1]} CONTRA ${m[2]}`)],
    [/^KEKKUSHIN · (\w+)$/, (L, m) => { const x = find(L, m[1]); return x && 'KEKKUSHIN · ' + x; }],
    [/^(.+?) will train on (.+?)\. Rotate the wheel, hit Random, or press Start\.$/, (L, m) => J(L, `${m[1]} · ${part(L, m[2])}で修行。ステージを選んでください。`, `${m[1]} entrena en ${part(L, m[2])}. Elige el escenario.`)],
    [/^(.+?) vs (.+?) at (.+?)\. Format: (\dv\d)\. .*$/, (L, m) => J(L, `${m[1]} 対 ${m[2]} · ${part(L, m[3])} · ${m[4]}`, `${m[1]} contra ${m[2]} · ${part(L, m[3])} · ${m[4]}`)],
    [/^((?:選択|Selec)[^:：]*[:：] ?)(.+)$/, (L, m) => { const x = find(L, m[2]); return x && m[1] + x; }],
    [/^([◀▶←→⚔⌨🔊🖥↶] ?\s?)(.+)$/u, (L, m) => { const x = find(L, m[2]); return x && m[1] + x; }]
  ];
  const cache = { ja: new Map(), es: new Map() };
  function tr(L, s) {
    const C = cache[L]; if (C.has(s)) return C.get(s); let o = find(L, s);
    if (!o) for (const [re, f] of PAT) { const m = re.exec(s); if (m) { o = f(L, m); if (o) break; } }
    if (o === s) o = null; if (C.size > 3000) C.clear(); C.set(s, o || null); return o || null;
  }
  const lang = () => { const l = document.documentElement.lang; return l === 'ja' || l === 'es' ? l : null; };
  const was = new WeakMap(), touched = new Set(); let seen = null;   // node -> { en, out }
  function text(n, L) {
    const raw = n.nodeValue; if (!raw || raw.length > 700) return; const w = was.get(n), src = w && w.out === raw ? w.en : raw;
    if (!L) { if (w && w.out === raw) n.nodeValue = w.en; was.delete(n); return; }
    if (!/[A-Za-z]{2}/.test(src)) return; const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName) || p.closest('[translate=no]')) return;
    const o = tr(L, src.replace(/\s+/g, ' ').trim()); if (!o) { if (w && w.out === raw) { n.nodeValue = w.en; was.delete(n); } return; }
    if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.value);   // the option keeps meaning what it meant
    const out = /^\s*/.exec(src)[0] + o + /\s*$/.exec(src)[0]; if (out === raw) return; was.set(n, { en: src, out }); touched.add(new WeakRef(n)); n.nodeValue = out;
  }
  function walk(root, L) { if (root.nodeType === 3) return text(root, L); if (root.nodeType !== 1) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) text(n, L); if (root.querySelectorAll && L) root.querySelectorAll('[placeholder]').forEach(e => { const o = tr(L, e.placeholder); if (o) e.placeholder = o; }); }
  const all = () => { const L = lang(); if (!L) { for (const r of touched) { const n = r.deref(); if (n) text(n, null); } touched.clear(); } else walk(document.body, L); seen = L; };
  new MutationObserver(list => { const L = lang(); if (L !== seen) return all(); if (!L) return; for (const m of list) { if (m.type === 'characterData') text(m.target, L); else m.addedNodes.forEach(n => walk(n, L)); } })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['lang'] });
  window.CWTranslate = { tr, all }; all();
})();
