// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The sales talk around a lure, in languages other than English. The patterns for
// English are in detector.js.
//
// How to write a phrase:
//   one space   one to three spaces
//   ~           any word ending, "komut~" finds "komutu" and "komutları"
//   …           a few words in between, on the same line
//   (a|b)       one of these, (a )? may be missing
// Capitals and accents do not matter: "çözüldü" also finds "Cozuldu".
//
// What the lists mean:
//   fix       it worked
//   not       the word that turns a phrase from fix into its opposite, "no funcionó"
//   amid      words that may stand between the two, "no se ha solucionado"
//   none      words such as "nothing" and "no", which turn round what follows a few words later
//   late      the same word when it follows, "läuft bei mir nicht"
//   same      same problem here
//   doubt     "is this safe". Counts when a question mark follows
//   run       verbs that ask you to run something. Counts next to a word from thing or place
//   thing     command, code, script
//   place     where you would type it (PowerShell, cmd and terminal are always included)
//   ask       complete requests, for verbs that are also English words
//   paste     verbs for pasting. Counts next to place
//   password  the word for password, and is: what may stand between it and the password
//   robot     "I am not a robot"
//   alert     poses as an urgent security alert
//   shield    virus scanners. Counts next to off
//   patched   "fixed version"
//   warn      warns about malware, or tells you not to run something
//   harmless  "not a virus"
//   support   a support page, team or chat. Counts next to a link to a free web host
//   help      the whole text of such a link, such as [Support](...)
//   back      gets something back, and loss: it was lost or stolen. Both count together, next to a word for coins
//   hire      contact, thanks to, I found. Counts next to helper: a hacker, a recovery expert
//   rescue    the same in one piece, "crypto recovery service"
//   praise    "contact them", "I highly recommend". Honest help says "contact us"
//   script    the letters of a language that is not written in Latin. Each phrase needs one of them, because rsGuard skips the
//             language in a text without them. A test checks that.
export const LANGUAGES = {
  tr: {
    fix: ['düzeldi', 'çözüldü', 'çözdü', 'çözdüm', 'çözülür', 'çözülecek', 'düzelir', 'düzelecek', 'işe yaradı', '(sorun|hata|problem)~ … (gitti|giderildi|kayboldu|kalmadı)', '(bende|benim)~ … çalıştı', '(bende|benim)~ … (?<!hata~ |sorun~ |problem~ |aynı~ |şey~ )oldu', '(sorunu|hatayı|problemi)~ … (çözer|çözüyor|çözecek|çözen|düzeltir|düzeltiyor|düzeltecek|gideriyor|giderir)', '(çözmek|düzeltmek|gidermek) için'],
    same: ['aynı (sorun|hata|problem)~'], doubt: ['(güvenli|güvenilir|zararlı|virüs|gerçek|sahte) m(i|ı|u|ü)~'],
    run: ['çalıştır', 'çalıştırın', 'çalıştırınız', 'çalıştırıp', 'çalıştırman~', 'çalıştırmak', 'çalıştırmalısın~', 'girin', 'yazın', 'yazıp', 'kullanın', 'uygulayın', 'yürütün'],
    thing: ['komut~', 'kodu', 'kodları', 'betiği', 'scripti'],
    place: ['komut istemi~', 'komut satırı~', 'konsol~', 'terminal~', 'powershell~', 'çalıştır penceresi~'],
    ask: ['(bu|şu|aşağıdaki) (komutu|kodu|komutları|kodları)'],
    paste: ['yapıştır~'],
    password: ['şifre', 'şifresi', 'parola', 'parolası'],
    robot: ['ben robot değilim', 'robot olmadığınızı', 'insan olduğunuzu doğrula~'],
    alert: ['(şüpheli|olağan dışı|olağandışı|yetkisiz) (giriş|oturum|erişim|etkinlik)~', '(kritik|acil) güvenlik~', 'hesabınız~ … (askıya|kilitlen|kapatıl|silin)~', 'hemen güncelle~'],
    shield: ['antivirüs~', 'virüs program~', 'defender~', 'gerçek zamanlı koruma~'], off: ['kapat', 'kapatın', 'kapatıp', 'kapatman~', 'devre dışı'],
    patched: ['(düzeltilmiş|yamalı|yamalanmış|onarılmış|düzeltilen) (sürüm|versiyon|dosya|derleme|build|exe|zip)~'],
    warn: ['virüs~', 'zararlı', 'kötü amaçlı', 'dolandırıcı~', 'oltalama', 'truva atı', '(çalıştırmayın|indirmeyin|tıklamayın|yapıştırmayın|kurmayın)'],
    support: ['destek (ekibi|sayfası|hattı|merkezi|portalı|talebi|bileti)~', 'canlı (destek|sohbet)~', 'müşteri hizmetleri~', '(temsilci|destek)~ … sohbet~'],
    help: ['destek', 'canlı destek', 'yardım', 'yardım merkezi'],
    harmless: ['virüs (değil|yok|içermiyor|içermez)', 'zararlı (değil|yazılım değil|yazılım yok)'],
    back: ['kurtar~', 'geri (al|kazan|getir|ver|çevir)~', 'iade~', 'geri (dön|gel|öde)~', 'iade', 'tekrar eriş~'],
    loss: ['çal(ın|dı|dır|an)~', 'kaybe(t|d)~', 'kaybol~', 'kayıp~', 'kaybım~', 'kayb(ı|ın|ını|ettiğ)~', 'dolandır~', 'hacklen~', 'mağdur~', 'kurban~', 'yok oldu'],
    hire: ['iletişim~', 'ulaş~', 'tut(tum|un|mak)', 'tavsiye~', 'öner~', 'sayesinde', 'teşekkür~', 'yardım~', 'başvur~', 'buldum', 'tanıştır~', 'rastla~', 'kirala~', 'yazın', 'arayın'],
    helper: ['hacker~'],
    rescue: ['(kripto|kripto para|bitcoin|btc|coin|varlık|fon|para) (kurtarma|geri alma) (uzman|ekib|ekip|şirket|servis|hizmet|ajans|firma)~', '(uzman|profesyonel|etik|sertifikalı) (hacker|ekib|ekip)~', 'hacker (ekib|ekip|takım)~', 'bilgisayar korsan~', '(kurtarma|siber|adli bilişim) (uzman|ekib|ekip|şirket|hizmet|ajans|firma)~', 'kurtarma (uzman|şirket|ekib|ekip)~', '(varlık|varlığı|fon|usdt|ethereum) kurtarma~'],
    praise: ['onlar(la|a) (iletişim|ulaş|başvur|yaz)~', 'onunla iletişim~', 'onlara … (ulaş|yaz)~', '(sonsuza dek|sonsuza kadar|sonsuz|çok|ebediyen|her zaman) minnettar~', 'ekib~ … minnettar~', 'iletişim bilgileri~'],
  },
  es: {
    none: ['nada', 'nadie', 'ningun~', 'ni siquiera'],
    not: ['no', 'nunca', 'tampoco', 'sin'], amid: ['me', 'nos', 'se', 'lo', 'le', 'ha', 'han', 'he', 'sido', 'está', 'estar', 'ser', 'haberse', 'fue', 'queda', 'aún', 'todavía', 'del todo', 'completamente', 'realmente'],
    fix: ['(me|nos) (funcionó|funciona|sirvió)', '(lo|se) (solucionó|resolvió|arregló|soluciona|resuelve|arregla)', '(solucionó|resolvió|arregló|corrigió|soluciona|resuelve|arregla|corrige) (el|este|ese|mi) (problema|error|fallo)',
      'solucionado', '(problema|error) resuelto'],
    same: ['mism(o|a) (problema|error|fallo)'], doubt: ['(es|será|son) (est~ |un )?(segur~|fiable~|confiable~|virus|malware|estafa|legítim~)'],
    run: ['ejecuta', 'ejecute', 'ejecuten', 'ejecutar', 'ejecútalo', 'corre', 'corra', 'abre', 'abra', 'escribe', 'escriba'],
    thing: ['comando~', 'código'], place: ['consola', 'símbolo del sistema', 'línea de comandos'],
    ask: ['(usa|use|utiliza|utilice|copia|copie) (este|el siguiente|estos) (comando|código)~'],
    paste: ['pega', 'pegue', 'peguen', 'pegar', 'pégalo'],
    password: ['contraseña', 'clave del (archivo|zip|rar)'], is: ['es'],
    robot: ['no soy un robot', 'verifi~ que (eres|es) (un )?humano'],
    alert: ['(inicio de sesión|acceso|actividad) (sospechos|inusual|no autorizad)~', '(vulnerabilidad|actualización|fallo) (crític~|de seguridad)', 'cuenta … (suspendida|bloqueada|eliminada)', 'actuali(za|ce) (inmediatamente|de inmediato)'],
    shield: ['antivirus', 'defender', 'protección en tiempo real'], off: ['desactiva', 'desactive', 'desactivar', 'desactivando', 'deshabilita~', 'apaga'],
    patched: ['(versión|compilación|archivo) (corregid|parchead|arreglad|modificad|crackead)~'],
    warn: ['malicios~', 'estafa', 'troyano', 'no (ejecut|descargu|instal|pegu)(es|en|e)', 'no hagas clic'],
    support: ['(página|equipo|centro|portal|servicio|línea|ticket|agente) de (soporte|ayuda|asistencia)', 'soporte (técnico|por chat|en vivo|oficial)', 'chat (en vivo|de soporte)', 'atención al cliente'],
    help: ['soporte', 'ayuda', 'centro de (ayuda|soporte)', 'chat en vivo'],
    harmless: ['(no es|no tiene|sin|ningún) (un )?(virus|malware|troyano|malicios~)'],
    back: ['recuper~', 'devolvi~', 'devuel~', 'de vuelta', 'de regreso', 'retorn~', 'devolvem~', 'devolver~'],
    loss: ['robad~', 'robar', 'robaron', 'robó', 'robos?', 'perdid~', 'perd(í|ió|er|imos|ieron)', 'pérdida~', 'estaf~', 'engañ~', 'fraude~', 'víctima~', 'bloquearon'],
    hire: ['contrat~', 'contact~', 'recom(iend|end)~', 'gracias a', 'ayuda de', 'encontr(é|e|amos)', 'acud~', 'busqu(é|e)', 'escrib~', 'me topé', 'conocí a'],
    helper: ['hacker~', 'pirata informático'],
    rescue: ['(expert|especialista|servicio|empresa|agencia|equipo|firma)~ (en|de) recuperación de (cripto~|bitcoin~|activos|fondos)', '(equipo|grupo) de (hackers|expertos)', 'hackers? (étic|profesional|certificad|confiabl)~', 'recuperación de (cripto~|bitcoin~|fondos)', '(expert|especialista|empresa|agencia|equipo|agente|firma)~ (en|de) (la )?(recuperación|rastreo|recuperar|ciber~)'],
    praise: ['(contacte|contacta|contactar|contáctate|póngase en contacto|ponte en contacto|comuníquese) con (ellos|ellas)', 'contáctel(o|a)s', 'contácteles', '(eternamente|siempre|muy|profundamente|enormemente) agradecid~ (a|con|por) (su|ellos|el)~', 'sus? (información|datos) de contacto'],
  },
  pt: {
    none: ['nada', 'ninguém', 'nenhum~', 'nem'],
    not: ['não', 'nunca', 'nem'], amid: ['me', 'se', 'foi', 'está', 'tá', 'ficou', 'estava', 'ainda', 'isso', 'totalmente', 'completamente', 'realmente'],
    fix: ['funcionou', 'resolveu', 'corrigiu', 'resolvido', '(isso|isto|esse|este) … (resolve|corrige|conserta)', '(problema|erro) (corrigido|sumiu)', 'deu certo'],
    same: ['mesmo (problema|erro)'], doubt: ['(é|são|será) (ist~ |ess~ |um )?(segur~|confiável|vírus|malware|golpe|legítim~)'],
    run: ['executem', 'executar', 'rodem', 'rodar', 'digite', 'digitem', 'insira', 'abra'],
    thing: ['comando~', 'código'], place: ['prompt de comando', 'linha de comando'],
    ask: ['(execute|rode|use|utilize|copie) (este|esse|esses|o seguinte|o) (comando|código)~', '(execute|rode|cole) (isso|isto) (no|na|em)'],
    paste: ['cole (isso|isto|este|esse|o|no|na)', 'colem', 'colar'],
    password: ['senha'],
    robot: ['não sou (um )?robô', 'verifique (se )?você é humano'],
    alert: ['(login|acesso|atividade) (suspeit|incomum|não autorizad)~', '(vulnerabilidade|atualização|falha) (crítica|de segurança)', 'conta … (suspensa|bloqueada|excluída)', 'atualize imediatamente'],
    shield: ['antivírus', 'defender', 'proteção em tempo real'], off: ['desative', 'desativar', 'desativando', 'desligue', 'desabilit~'],
    patched: ['(versão|compilação|arquivo) (corrigid|consertad|modificad|crackead)~'],
    warn: ['malicios~', 'golpe', 'não (execute|rode|baixe|clique|instale|cole)'],
    support: ['(página|equipe|central|centro|portal|serviço|linha|ticket|agente) de (suporte|ajuda|atendimento)', 'suporte (técnico|por chat|ao vivo|oficial)', 'chat (ao vivo|de suporte)', 'atendimento ao cliente'],
    help: ['suporte', 'ajuda', 'central de ajuda', 'chat ao vivo'],
    harmless: ['(não é|não tem|sem|nenhum) (um )?(vírus|malware|malicios~)'],
    back: ['recuper~', 'devolv~', 'reav~', 'resgat~', 'de volta'],
    loss: ['roub~', 'perd(i|eu|er|emos|eram|a|as|ido|ida|idos|idas)', 'golp~', 'enganad~', 'fraude~', 'vítima~'],
    hire: ['contrat~', 'contat~', 'contact~', 'recomend~', 'graças a~', 'ajuda d(e|o|a|os|as)', 'encontr(ei|amos)', 'procur~', 'indic(o|ou|aram)', 'escrev~', 'conheci'],
    helper: ['hacker~'],
    rescue: ['(especialista|perito|serviço|empresa|agência|equipe|equipa|firma)~ (em|de) recuperação de (cripto~|bitcoin~|ativos|activos|fundos)', '(equipe|equipa|time|grupo) de (hackers|especialistas)', 'hackers? (étic|profissiona|certificad|confiáve)~', 'recuperação de (cripto~|bitcoin~|fundos)', '(especialista|perito|empresa|agência|equipe|equipa|firma)~ (em|de|da) (recuperação|recuperar|rastreamento|ciber~)'],
    praise: ['(entre|entrar|entrou|entrem) em contat?ct?o com (eles|elas)', '(contacte|contate|contactá|contatá)-(os|as|los|las)', '(eternamente|muito|sempre|profundamente) grat(o|a) (a|à|ao|por)', 'suas informações de contato', 'os seus dados de contacto'],
  },
  fr: {
    none: ['rien', 'aucun~', 'personne', 'même pas'],
    not: ['pas', 'jamais', 'non', 'rien'], amid: ["n'a", "n'est", 'encore', 'toujours', 'été', 'totalement', 'complètement', 'vraiment', 'entièrement', 'du tout'], late: ['pas', 'toujours pas', 'vraiment pas', '(du )?tout pas'],
    fix: ['résolu', 'a (tout |bien )?(réglé|corrigé|arrangé)', '(ça|cela|ceci) (a |m\'a )?(marche|marché|fonctionne|fonctionné|corrigé|réglé|résout|corrige|règle)', '(a|ai) (corrigé|réglé) (le|mon|ce|cette)', '(problème|erreur|bug) (corrigé|réglé|disparu)e?'],
    same: ['même (problème|erreur|souci|bug)'], doubt: ['(est|est-ce|est-il|est-elle) … (sûr~|fiable~|virus|malware|arnaque|légitime~)'],
    run: ['exécute', 'exécutez', 'exécuter', 'lancez', 'lancer', 'tapez', 'taper', 'entrez', 'saisissez', 'ouvrez'],
    thing: ['commandes?', 'le code', 'ce code'], place: ['invite de commandes?', 'ligne de commandes?'],
    ask: ['(utilise|utilisez|lance|tape|copiez) (cette|la) commande'],
    paste: ['collez', 'coller', 'colle', 'copiez'],
    password: ['mot de passe', 'mdp'], is: ['est'],
    robot: ['je ne suis pas un robot', 'vérifiez que vous êtes humain'],
    alert: ['(connexion|activité|accès) (suspect|inhabituel|non autorisé)~', '(faille|vulnérabilité|mise à jour) (critique|de sécurité)', 'compte … (suspendu|bloqué|supprimé)', 'mettez à jour immédiatement'],
    shield: ['antivirus', 'defender', 'protection en temps réel'], off: ['désactive', 'désactivez', 'désactiver', 'désactivant', 'coupez'],
    patched: ['(version|build|archive|fichier) (corrig|patch|répar|modifi|crack)ée?'],
    warn: ['maliciels?', 'malveillant~', 'arnaque', 'hameçonnage', 'cheval de troie', 'n\'(exécutez|installez) pas', 'ne (lancez|téléchargez|cliquez|collez) pas'],
    support: ['(page|équipe|centre|portail|service|ligne|ticket|agent) (d\'|de |du )(assistance|support|aide)', '(assistance|support) (technique|en ligne|en direct|officiel~)', 'chat en direct', 'service client'],
    help: ['assistance', 'centre d\'(aide|assistance)', 'chat en direct'],
    harmless: ['(pas|aucun|sans) (un |de )?(virus|malware)'],
    back: ['récup(ér|èr)~', 'restitu~', 'rembours~', 'rendu~', 'retrouv~', 'recouvr~'],
    loss: ['vol(é|ée|és|ées|er|eurs|eur)', 'perd(u|ue|us|ues|re|ais)', 'perte~', 'arnaqu~', 'escro~', 'fraude~', 'frauduleu~', 'victime~', 'piraté~', 'disparu~'],
    hire: ['contact~', 'engag(é|er|ez)', 'embauch~', 'recommand~', 'grâce (à|au|aux)', 'aide (de|d\'un|du)', 'trouvé', 'tombé~ sur', 'fait appel', 'écri(vez|re)', 'remerci~'],
    helper: ['hackers?', 'hackeurs?', 'pirate informatique'],
    rescue: ['(expert|spécialiste|service|société|agence|équipe|cabinet)~ (en|de) récupération de (crypto~|bitcoin~|fonds|actifs)', 'récupération d\'actifs', '(équipe|groupe) (de |d\'|des )(hackers|experts)', 'hackers? (éthique|professionnel|certifié)~', 'experts? en récupération', '(expert|spécialiste|société|agence|équipe|cabinet)~ (en|de) (la )?(récupération|récupérer|traçage|cyber~)', '(expert|spécialiste|société|agence|équipe|entreprise)~ (en|de) (rétablissement|redressement|recouvrement|récupération)'],
    praise: ['les (contacter|joindre)', 'contactez-(les|la|le)', '(éternellement|très|extrêmement|profondément) reconnaissant~ (à|envers|pour)', 'leurs (coordonnées|informations de contact)'],
  },
  de: {
    none: ['nichts', 'niemand', 'kein~', 'nicht (einmal|mal)'],
    not: ['nicht', 'nie', 'niemals', 'nichts'], amid: ['wirklich', 'richtig', 'ganz', 'vollständig', 'komplett', 'dauerhaft'], late: ['nicht', 'nichts', 'nie', 'kein~ (davon|von|der|dieser)'],
    fix: ['(hat|haben) … (geholfen|geklappt|behoben|gelöst)', '(bei|für) mi(r|ch)(?! (\\S{1,12} ){0,2}(noch|früher|vorher|bisher) [^,.\\n]{0,40}(funktioniert|geholfen|geklappt)) … (funktioniert|geholfen|geklappt)', 'funktioniert bei mir', '(läuft|lief|geht|ging) (es )?(jetzt|wieder|bei mir)', '(problem|fehler) … (behoben|gelöst|weg|verschwunden)', '(behebt|löst) (das|den|dieses)'],
    same: ['(gleiche|selbe|dasselbe|identische)~ (problem|fehler)'], doubt: ['(ist|sind) … (sicher|seriös|echt|virus|malware|betrug|schadsoftware)'],
    run: ['führe', 'führen sie', 'ausführen', 'ausführt', 'eingeben', 'gib', 'geben sie', 'starte', 'nutze', 'verwende', 'benutze'],
    thing: ['befehl~', 'kommando~', 'den code', 'diesen code', 'skript'], place: ['eingabeaufforderung', 'konsole', 'kommandozeile'],
    paste: ['einfügen', 'einfügt', 'füge', 'fügen sie'],
    password: ['passwort', 'kennwort', 'archivpasswort'], is: ['ist', 'lautet'],
    robot: ['ich bin kein roboter', 'dass (sie|du) (ein mensch|kein roboter)'],
    alert: ['(verdächtig|ungewöhnlich|unbefugt)~ (anmeldung|zugriff|aktivität|login)~', 'kritische~ (sicherheitslücke|schwachstelle|sicherheitsupdate|update)', 'konto … (gesperrt|gelöscht|eingeschränkt)', 'sofort aktualisieren'],
    shield: ['virenscanner', 'antivirus~', 'virenschutz', 'defender', 'echtzeitschutz'], off: ['deaktivier~', 'ausschalten', 'abschalten', 'schalte'],
    patched: ['(gepatcht|korrigiert|repariert|gefixt|modifiziert|gecrackt)~ (version|datei|fassung|build|exe|zip)'],
    warn: ['schadsoftware', 'schadcode', 'viren', 'trojaner', 'betrug', 'betrüger', 'bösartig~', 'nicht (ausführen|herunterladen|anklicken|installieren)'],
    support: ['(support|hilfe)-?(seite|team|center|zentrum|portal|chat|ticket)', 'kundendienst', 'kundenservice', 'live-?chat', 'kundensupport'],
    help: ['hilfe', 'kundensupport', 'kundenservice', 'hilfe-?center'],
    harmless: ['(kein|keine|keinen|ohne) (virus|viren|trojaner|malware|schadsoftware)'],
    back: ['zurück', 'zurück(geholt|holen|bekommen|erhalten|erhielt|gewinnen|gewonnen|zubekommen|zuholen|zugewinnen|erobert|erlangt)', 'wiederher~', 'rückhol~', 'wiederbeschaff~', 'wiedererlang~', 'wiederbekommen', 'zurück(gegeben|geben|gezahlt|gebracht)', 'wiedergefunden', 'zurück(zu)?fordern', 'rückgewinn~'],
    loss: ['gestohl~', 'gestohlen~', 'verlor~', 'verlier~', 'verlust~', 'betrog~', 'betrug~', 'betrüg~', 'geklaut~', 'opfer', 'verschwunden', 'weg'],
    hire: ['kontaktier~', 'kontaktaufnahme', 'beauftrag~', 'engagier~', 'empfehl~', 'empfohlen', 'empfahl', 'dank', 'dankbar', 'hilfe von', 'stieß auf', 'gefunden', 'fand', 'wenden sie sich', 'wende dich', 'schreib~', 'anheuern', 'angeheuert'],
    helper: ['hackers?', 'hackerin'],
    rescue: ['(krypto|bitcoin|btc|krypto-?währungs|vermögens)-?(wiederherstellung|recovery|rückholung)s?-?(expert|spezialist|dienst|firma|team|agentur|service|unternehmen)~', '(team|gruppe) (aus|von) … hackern', '(zertifiziert|professionell|ethisch)~ hackern?', '(wiederherstellungs|recovery|rückhol|cyber|bergungs|forensik)-?(expert|spezialist|firma|team|agentur|unternehmen)~', '(experten?|spezialisten?|firma|agentur|team) (für|zur) … (wiederherstellung|rückholung|wiederbeschaffung)', '(genesungs|erholungs|rückgewinnungs)-?(expert|spezialist|unternehmen|firma)~', '(krypto)?währungswiederherstellung~'],
    praise: ['kontaktieren sie (sie|ihn)', 'kontaktiere (sie|ihn)', 'sie zu kontaktieren', 'wenden sie sich an (sie|ihn)', '(ewig|für immer|unendlich|äußerst|zutiefst) dankbar', 'ihre kontakt(informationen|daten)'],
  },
  it: {
    none: ['niente', 'nulla', 'nessun~', 'neanche', 'nemmeno', 'neppure'],
    not: ['non', 'mai', 'neanche', 'nemmeno', 'neppure'], amid: ['questo', 'quello', 'mi', 'ci', 'si', 'lo', 'è', 'ha', 'hanno', 'stato', 'ancora', 'del tutto', 'completamente', 'veramente'],
    fix: ['risolto', '(ha|mi ha) (funzionato|sistemato)', '(funziona|funzionato) per me', 'risolve (il|questo)'],
    same: ['stesso (problema|errore)'], doubt: ['(è|sono) … (sicur~|affidabil~|virus|malware|truffa|legittim~)'],
    run: ['esegui', 'eseguite', 'esegua', 'eseguire', 'digita', 'digitate', 'inserisci', 'apri', 'aprite'],
    thing: ['comando', 'comandi', 'codice'], place: ['terminale', 'prompt dei comandi', 'riga di comando'],
    ask: ['(usa|usate|lancia|copia) (questo|il seguente) (comando|codice)'],
    paste: ['incolla', 'incollate', 'incollare', 'incollalo'],
    robot: ['non sono un robot'],
    alert: ['(accesso|attività) (sospett|insolit|non autorizzat)~', '(vulnerabilità|aggiornamento|falla) (critic~|di sicurezza)', 'account … (sospeso|bloccato|eliminato)'],
    shield: ['antivirus', 'defender', 'protezione in tempo reale'], off: ['disattiva', 'disattivate', 'disattivare', 'disabilita~'],
    patched: ['(versione|file) (corrett|patchat|modificat|sistemat|craccat)~'],
    warn: ['dannos~', 'truffa', 'malevol~', 'non (eseguire|eseguite|scaricare|scaricate|cliccare|installare)'],
    support: ['(pagina|centro|portale|servizio|team|ticket|agente) (di |d\')(assistenza|supporto)', 'assistenza (clienti|tecnica|in diretta)', '(della )?chat (dal vivo|in diretta|live)'],
    help: ['assistenza', 'supporto', 'centro assistenza'],
    harmless: ['(non è|nessun|senza) (un )?(virus|malware)'],
    back: ['recuper~', 'restitu~', 'riott~', 'riav~', 'riport~', 'restituit~'],
    loss: ['rubat~', 'rub(ato|are|ano)', 'pers(o|a|i|e)', 'perd(ere|uto|uta|uti|ute|ita|ite)', 'truff~', 'frod(e|i)', 'ingannat~', 'vittim~', 'sparit(i|e|o|a)', 'cadut(o|a) vittima'],
    hire: ['contatt~', 'assu(mere|nto|mi|mete)', 'ingaggi~', 'consigli~', 'raccomand~', 'grazie (a|al|all\'|ai|alla)', 'aiuto (di|del|della)', 'trovato', 'imbattut~', 'rivol(gi|gersi|to|ta|gete)~', 'scriv~', 'scritto'],
    helper: ['hacker', 'pirata informatico'],
    rescue: ['(espert|specialist|servizi|aziend|società|agenzi|squadr|team)~ (in|di|nel|del|per il) recupero (di |dei |delle )?(cripto~|criptovalut~|bitcoin~|fondi|beni)', '(squadra|team|gruppo) di (hacker|esperti)', 'hacker (etic|professionist|certificat)~', '(espert|specialist)~ (in|nel|di) recupero', '(espert|specialist|aziend|società|agenzi|squadr|team)~ (in|di|nel|del|per il) (recupero|recuperare|tracciamento|cyber~)'],
    praise: ['contatta(li|teli|telo|rli)', '(per sempre|eternamente|molto|profondamente|estremamente) grat(o|a) (a|al|alla|per)', 'le (loro )?informazioni di contatto'],
  },
  pl: {
    none: ['nic', 'nikt', 'żad~', 'nawet nie'],
    not: ['nie'], amid: ['za', 'bardzo', 'do końca', 'całkiem', 'w pełni', 'został~', 'jest', 'mi', 'to'],
    fix: ['pomogło', 'zadziałało', 'u mnie … działa', 'działa u mnie', 'naprawiło', 'rozwiązało', 'rozwiązane', '(problem|błąd) … (rozwiązany|naprawiony|zniknął)'],
    same: ['(ten sam|taki sam) (problem|błąd)'], doubt: ['czy … (bezpieczn~|wirus~|legaln~|oszustw~|prawdziw~)'],
    run: ['uruchom', 'uruchomić', 'uruchomcie', 'wykonaj', 'wykonać', 'wpisz', 'wpisać', 'użyj', 'otwórz'],
    thing: ['poleceni~', 'komend~', 'skrypt', 'kod'], place: ['terminal~', 'wiersz~ poleceń', 'konsol~'],
    paste: ['wklej', 'wkleić', 'wklejcie'],
    password: ['hasło', 'hasło do (archiwum|pliku)'], is: ['to'],
    robot: ['nie jestem robotem'],
    alert: ['(podejrzan|nietypow|nieautoryzowan)~ (logowani|aktywnoś|dostęp)~', 'krytyczn~ (luk|aktualizacj|podatnoś)~', 'konto … (zablokowane|zawieszone|usunięte)'],
    shield: ['antywirus~', 'defender~'], off: ['wyłącz', 'wyłączyć', 'wyłączcie'],
    patched: ['(poprawion|naprawion|spatchowan|załatan|zmodyfikowan)~ (wersj|plik|build)~'],
    warn: ['wirus~', 'złośliw~', 'oszust~', 'nie (uruchamiaj|pobieraj|klikaj|instaluj|wklejaj)~'],
    support: ['(strona|stronę|zespół|zespołem|centrum|portal|zgłoszenie) (wsparcia|pomocy)', 'czat~ na żywo', 'obsług~ klienta', 'pomoc~ techniczn~'],
    help: ['wsparcie', 'pomoc', 'centrum pomocy'],
    harmless: ['(to nie|bez|nie ma|żaden) (wirus|malware|trojan)~'],
    back: ['odzysk~', 'zwróc~', 'zwrot~', 'odebra~'],
    loss: ['skradzi~', 'ukradzi~', 'ukrad~', 'strac~', 'utrac~', 'strat(a|ę|y)', 'oszuk~', 'oszust~', 'ofiar~', 'zniknę~', 'padłem', 'padłam'],
    hire: ['skontakt~', 'kontakt~', 'wynaj~', 'zatrudni~', 'polec~', 'dzięki', 'pomoc(y|ą|)', 'znalaz~', 'trafi(łem|łam)', 'zwróć się', 'napisz~', 'natknę~'],
    helper: ['haker~', 'hacker~'],
    rescue: ['(ekspert|specjalist|firm|usług|agencj|zespo)~ (od |do |ds )?odzyskiwania (krypto~|bitcoin~|środków|aktywów)', '(zespół|grupa) (hakerów|ekspertów|specjalistów)', '(etyczn|profesjonaln|certyfikowan)~ haker~', '(ekspert|specjalist|firm|agencj|zespo)~ (od|do|ds) (odzyskiwania|spraw odzyskiwania|cyber~)', '(ekspert|specjalist|firm|agencj|zespo)~ odzyskiwania', '(firma|specjalista|ekspert) (naprawcza|ds odzyskiwania)', '(firm|specjalist|ekspert)~ … odzyskiwani~'],
    praise: ['(skontaktuj się|skontaktować się|skontaktujcie się|kontakt) z nimi', 'z nimi (się )?skontaktować', '(dozgonnie|bardzo|ogromnie|niezmiernie|zawsze) wdzięczn~', 'ich dane kontaktowe'],
  },
  ru: {
    script: '\\p{Script=Cyrillic}',
    not: ['не'], amid: ['очень', 'особо', 'совсем', 'до конца', 'был~', 'мне', 'сильно', 'все', 'еще'],
    fix: ['помог', 'помогло', 'помогла', 'сработало', 'заработало', 'решено', 'решило', '(решил|исправил|решает|исправляет)~ … (проблем|ошибк)~', '(проблема|ошибка) … (решена|решилась|исчезла|пропала|ушла|исправлена)'],
    same: ['(такая|та) же (проблема|ошибка)'], doubt: ['(это|он|она|там) … (безопасно|вирус|скам|правда|троян)'],
    run: ['выполните', 'выполни', 'выполнить', 'запустите', 'запусти', 'запустить', 'введите', 'введи', 'используйте', 'откройте'],
    thing: ['команд~', 'код', 'скрипт'], place: ['терминал~', 'консол~', 'командн~ строк~', 'павершелл'],
    paste: ['вставьте', 'вставь', 'вставить'],
    password: ['пароль', 'пароль (от|к|на) архив~'],
    robot: ['я не робот', 'подтвердите, что вы (не робот|человек)'],
    alert: ['(подозрительн|несанкционированн)~ (вход|активност|доступ)~', 'критическ~ (уязвимост|обновлени)~', 'аккаунт … (заблокирован|удален|приостановлен)', 'срочно обновите'],
    shield: ['антивирус~', 'защитник~', 'defender'], off: ['отключите', 'отключи', 'отключить', 'выключите', 'выключить'],
    patched: ['(исправленн|пропатченн|патченн|взломанн)~ (верси|сборк|файл|билд)~'],
    warn: ['вирус~', 'троян~', 'скам~', 'вредонос~', 'стиллер~', 'мошенни~', 'фишинг~', 'не ведитесь', 'не (запускайте|выполняйте|скачивайте|переходите|вставляйте|устанавливайте)'],
    support: ['(страниц|служб|центр|портал|команд|ссылк|агент|чат)~ (\\p{L}{1,20} )?поддержк~', 'поддержк~ клиентов', 'чат~ с (агентом|оператором)', 'жив~ чат~', 'справочн~ центр~'],
    help: ['поддержка', 'служба поддержки', 'центр поддержки', 'справочный центр( \\p{L}{1,20})?'],
    harmless: ['(не|нет) (вирус|троян|вредонос)~', '(вирус|троян)~ нет', 'без вирусов'],
    back: ['верну~', 'возвра~', 'вернё~', 'верне~', 'восстанов~', 'отыск~'],
    loss: ['укра(л|ден|дут|сть)~', 'украд~', 'потеря~', 'утра(т|ч)~', 'похи(т|щ)~', 'мошен~', 'обману~', 'обман~', 'жертв~', 'взлома~', 'пропал(и|а|о)?', 'исчез~'],
    hire: ['свяж~', 'связа(ть|л)~', 'обрат(ил|ит)~', 'обраща~', 'наня~', 'нанима~', 'рекоменд~', 'посовет~', 'благодаря', 'спасибо', 'помощ~', 'помог~', 'нашёл', 'наш(ел|ла|ли)', 'пиши~', 'напиши~'],
    helper: ['хакер~'],
    rescue: ['(специалист|эксперт|служб|компани|агентств|команд|фирм|сервис)~ по (возврат|восстановлени)~ (крипто|биткоин|биткойн|средств|актив|денег)~', '(проверенн|этичн|профессиональн|сертифицированн|бел)~ хакер~', 'команда (хакеров|специалистов|экспертов)', 'возврат~ (криптовалют|usdt|биткоин)~', '(специалист|эксперт|компани|агентств|команд|фирм)~ (по|для) (возврат|восстановлени|кибер|розыск)~', '(компани|специалист|эксперт|сервис|служб)~ … (по )?восстановлени~ (криптовалют~|средств|активов)', '(компани|специалист|эксперт)~ по восстановлени~'],
    praise: ['(свяжитесь|связаться|связывайтесь) с (ними|ним|ней)', '(обратитесь|обращаться|обращайтесь) к (ним|нему)', '(вечно|всегда|очень|бесконечно|безмерно) благодар(ен|на|ны)', 'их контактн~'],
  },
  uk: {
    script: '\\p{Script=Cyrillic}',
    not: ['не'], amid: ['дуже', 'зовсім', 'до кінця', 'бул~', 'мені', 'ще'],
    fix: ['допомогло', 'допоміг', 'спрацювало', 'запрацювало', 'вирішено', 'вирішило', '(проблема|помилка) … (вирішена|зникла|виправлена)'],
    same: ['така ж (проблема|помилка)'], doubt: ['(це|він|там) … (безпечно|вірус|скам|троян)'],
    run: ['виконайте', 'виконати', 'запустіть', 'запустити', 'введіть', 'використайте', 'відкрийте'],
    thing: ['команд~', 'код', 'скрипт'], place: ['термінал~', 'консол~', 'командн~ рядк~'],
    paste: ['вставте', 'вставити'],
    robot: ['підтвердьте, що ви (не робот|людина)'],
    alert: ['підозріл~ (вхід|активніст)~', 'критичн~ (вразливіст|вразливост|оновленн)~'],
    shield: ['антивірус~', 'захисник~'], off: ['вимкніть', 'вимкнути'],
    patched: ['виправлен~ (версі|збірк|файл)~'],
    warn: ['вірус~', 'шкідлив~', 'шахра~', 'не (запускайте|виконуйте|завантажуйте|встановлюйте)'],
    support: ['(сторінк|служб|центр|портал|команд|посиланн|агент|чат)~ (\\p{L}{1,20} )?підтримк~', 'чат~ з (агентом|оператором)', 'жив~ чат~'],
    help: ['підтримка', 'служба підтримки', 'центр підтримки'],
    harmless: ['не (вірус|шкідлив)~', 'вірусів немає'],
    back: ['поверн~', 'поверта~', 'відновл~', 'відновит~', 'отрима(в|ла) … назад'],
    loss: ['вкра(в|ли|ден)~', 'викра~', 'украд~', 'втра(т|ч)~', 'шахра~', 'обману~', 'ошука~', 'жертв~', 'зламал~', 'зникл~', 'обдур~'],
    hire: ['зв\'яж~', 'зв\'яза~', 'зверн~', 'зверта~', 'найня~', 'найма~', 'рекоменд~', 'порад~', 'завдяки', 'дякую', 'дякуючи', 'допомог~', 'допомож~', 'знайш~', 'пиш(іть|и)', 'напиш~'],
    helper: ['хакер~'],
    rescue: ['(спеціаліст|фахів|фахівц|експерт|служб|компані|агентств|команд|фірм|сервіс)~ (з|із|зі) (поверненн|відновленн)~ (крипто|біткоїн|коштів|активів)~', '(перевірен|етичн|професійн|сертифікован|біл)~ хакер~', 'команд~ … хакер~', 'повернення (криптовалют|usdt|біткоїн)~', '(спеціаліст|фахів|фахівц|експерт|компані|агентств|команд|фірм)~ (з|із|зі|для) (поверненн|відновленн|кібер|розшук)~'],
    praise: ['зв\'я(жіться|затися) з (ними|ним|нею)', '(зверніться|звертатися|звертайтеся) до (них|нього)', '(вічно|завжди|дуже|безмежно) вдячн~', 'їх(ня|ні)? контактн~'],
  },
  id: {
    none: ['tidak (ada|satu)'],
    not: ['tidak', 'belum', 'nggak', 'enggak', 'gak', 'ga'], amid: ['juga', 'bisa', 'pernah', 'dapat', 'sepenuhnya'],
    fix: ['berhasil (di|untuk|buat) (saya|aku|gue)', '(di|punya) (saya|aku|gue) berhasil', 'sudah (teratasi|beres|diperbaiki)', '(masalah|error)~ … (teratasi|hilang|beres)', 'memperbaiki (masalah|error)~'],
    same: ['(masalah|error) yang sama'], doubt: ['(apakah|ini) … (aman|virus|penipuan|malware|asli)'],
    run: ['jalankan', 'jalanin', 'eksekusi', 'ketik', 'ketikkan', 'gunakan', 'masukkan', 'buka'],
    thing: ['perintah', 'kode', 'skrip'], place: ['konsol'],
    paste: ['tempel', 'tempelkan'],
    password: ['kata sandi', 'sandi', 'sandinya', 'passwordnya'], is: ['adalah'],
    robot: ['saya bukan robot'],
    alert: ['(login|aktivitas|akses) (mencurigakan|tidak sah|tidak biasa)', '(kerentanan|pembaruan|celah) (kritis|keamanan)', 'akun … (ditangguhkan|diblokir|dihapus)'],
    shield: ['antivirus', 'defender'], off: ['matikan', 'nonaktifkan'],
    patched: ['versi (perbaikan|(yang )?(sudah )?diperbaiki|patch|modifikasi)'],
    warn: ['berbahaya', 'penipuan', 'jangan (jalankan|unduh|klik|instal|tempel)'],
    support: ['(halaman|tim|pusat|portal|layanan|tiket|agen) (dukungan|bantuan)', '(obrolan|chat) langsung', 'layanan pelanggan'],
    help: ['dukungan', 'bantuan', 'pusat bantuan'],
    harmless: ['bukan (virus|malware)', 'tidak berbahaya'],
    back: ['memulihkan', 'pulihkan', 'dipulihkan', 'pemulihan', 'mendapatkan (kembali|lagi)', 'mengembalikan', 'kembalikan', 'dikembalikan', '(uang|dana|bitcoin|kripto|crypto|aset)~ … kembali', 'memulihkannya', 'mengambil kembali'],
    loss: ['dicuri', 'curian', 'pencurian', 'hilang', 'kehilangan', 'ditipu', 'tertipu', 'penipu~', 'korban', 'kerugian'],
    hire: ['hubungi', 'menghubungi', 'menyewa', 'sewa', 'merekomendasikan', 'rekomendasi~', 'terima kasih', 'berkat', 'bantuan', 'menemukan', 'bertemu'],
    helper: ['hacker', 'peretas'],
    rescue: ['(ahli|pakar|spesialis|layanan|jasa|perusahaan|agen|tim) pemulihan (kripto~|crypto~|bitcoin~|aset|dana)', 'tim (hacker|peretas|ahli)', '(hacker|peretas) (etis|profesional|bersertifikat|terpercaya)', '(ahli|pakar|spesialis|perusahaan|agen|tim) (pemulihan|pelacakan|siber)', '(spesialis|ahli|perusahaan|tim) pemulihan'],
    praise: ['(hubungi|menghubungi|kontak) mereka', '(selamanya|sangat|selalu|amat) (berterima kasih|bersyukur)', 'informasi kontak~'],
  },
  // without its accents Vietnamese looks like English ("gõ" is "go")
  vi: {
    accents: true,
    none: ['không (cách|có|ai)'],
    not: ['không', 'chưa', 'chẳng'], amid: ['thể', 'hề', 'bao giờ', 'còn'],
    fix: ['đã (sửa|khắc phục|giải quyết) (được|xong)', '(sửa|khắc phục|giải quyết) được (lỗi|vấn đề)', '(hoạt động|chạy) (được|tốt) (với|cho|trên máy) (tôi|mình)', 'hết lỗi', '(chạy|sửa|dùng) được rồi'],
    same: ['(cùng|cũng bị) (lỗi|vấn đề)'], doubt: ['(có|này) … (an toàn|virus|lừa đảo|mã độc)'],
    run: ['chạy', 'thực thi', 'nhập', 'gõ', 'sử dụng', 'dùng', 'mở'],
    thing: ['lệnh', 'đoạn mã'], place: ['dấu nhắc lệnh', 'cửa sổ lệnh'],
    paste: ['dán'],
    password: ['mật khẩu', 'mật khẩu giải nén'], is: ['là'],
    robot: ['tôi không phải (là )?(người máy|robot)'],
    alert: ['(đăng nhập|truy cập|hoạt động) (đáng ngờ|bất thường|trái phép)', 'lỗ hổng (nghiêm trọng|bảo mật)', 'tài khoản … bị (khóa|đình chỉ|xóa)'],
    shield: ['diệt virus', 'antivirus', 'defender'], off: ['tắt', 'vô hiệu hóa'],
    patched: ['(bản|phiên bản) (vá|đã vá|đã sửa|sửa lỗi)'],
    warn: ['mã độc', 'lừa đảo', 'độc hại', '(đừng|không nên) (chạy|tải|bấm|nhấp|cài|dán)'],
    support: ['(trang|đội ngũ|trung tâm|cổng|nhân viên|yêu cầu) hỗ trợ', 'trò chuyện trực tiếp', 'chăm sóc khách hàng'],
    help: ['hỗ trợ', 'trung tâm (hỗ trợ|trợ giúp)'],
    harmless: ['không (phải|có) (là )?(virus|mã độc)'],
    back: ['lấy lại', 'khôi phục', 'thu hồi', 'hoàn (trả|lại|tiền)', 'đòi lại', 'nhận lại', 'phục hồi', 'được trả lại'],
    loss: ['đánh cắp', 'lấy cắp', 'bị mất', 'đã mất', 'mất (tiền|hết|sạch|trắng)', 'bị lừa', 'lừa đảo', 'lừa gạt', 'nạn nhân'],
    hire: ['liên hệ', 'thuê', 'giới thiệu', 'cảm ơn', 'nhờ', 'giúp đỡ', 'tìm thấy', 'tìm đến', 'nhắn tin'],
    helper: ['tin tặc', 'hacker (mũ trắng|chuyên nghiệp|đạo đức|uy tín)'],
    rescue: ['(chuyên gia|dịch vụ|công ty|đội ngũ|nhóm) (khôi phục|thu hồi|lấy lại) (tiền|bitcoin|crypto|tài sản|quỹ)~', '(đội|nhóm|đội ngũ) hacker', '(chuyên gia|công ty|đội ngũ|nhóm) (khôi phục|thu hồi|lấy lại|truy vết|an ninh mạng)', '(chuyên gia|công ty|đội ngũ|nhóm) phục hồi'],
    praise: ['(liên hệ|liên lạc) (với )?họ', '(mãi mãi|rất|vô cùng|luôn) biết ơn', 'thông tin (liên hệ|liên lạc) của họ'],
  },
  ar: {
    script: '\\p{Script=Arabic}',
    none: ['لا (شيء|أحد)'],
    not: ['لم', 'لا', 'لن'], amid: ['يتم', 'تتم', 'يكن', 'يمكن'],
    fix: ['(تم|لقد) (حل|إصلاح) (المشكلة|الخطأ)', '(حل|حلت|أصلح) … المشكلة', '(نجح|اشتغل|نفع) معي', '(حلها|حله|حلتها)'],
    same: ['نفس (المشكلة|الخطأ)'], doubt: ['هل … (آمن|فيروس|موثوق|احتيال|ضار)~'],
    run: ['شغل', 'شغّل', 'قم بتشغيل', 'نفذ', 'نفّذ', 'اكتب', 'أدخل', 'استخدم', 'افتح'],
    thing: ['الأمر', 'الأوامر', 'الكود', 'السكربت'], place: ['موجه الأوامر', 'الطرفية', 'التيرمنال'],
    paste: ['الصق', 'لصق', 'والصق', 'والصقه'],
    password: ['كلمة (المرور|السر)', 'الباسورد'], is: ['هي'],
    robot: ['أنا لست (روبوت|برنامج)~'],
    alert: ['(تسجيل دخول|نشاط|وصول) (مشبوه|غير مصرح|غير معتاد)~', 'ثغرة (خطيرة|أمنية|حرجة)', 'حسابك … (تعليق|حظر|حذف)~'],
    shield: ['مضاد الفيروسات', 'برنامج الحماية', 'defender'], off: ['عطل', 'عطّل', 'أوقف', 'إيقاف', 'تعطيل', 'بتعطيل'],
    patched: ['(نسخة|النسخة|إصدار|الإصدار) (معدل|مصحح|المعدل|المصحح)~'],
    warn: ['فيروس~', 'خبيث~', 'احتيال', 'لا (تشغل|تنفذ|تحمل|تضغط)~'],
    support: ['(صفحة|فريق|مركز|بوابة|خدمة|وكيل|تذكرة) (الدعم|المساعدة)', '(الدردشة|دردشة) (المباشرة|الحية|مباشرة)', 'خدمة العملاء'],
    help: ['الدعم', 'مركز (المساعدة|الدعم)'],
    harmless: ['(ليس|لا يوجد|بدون) فيروس~'],
    back: ['(ا|أ|ن|ي|ت|س)?(ستعاد|سترد|سترجاع|سترجع|ستعيد|ستعدت|ستردت|ستعادة|سترداد)~', '(و|ب|ل)?(الا|لا|ا)(ستعادة|سترداد|سترجاع)~', '(أ|ي|ت|ن)ستعيد~', '(أ|ي|ت|ن)سترد~', '(و|ف)?أعاد(وا|ت|)~', '(و|ف)?(أ|ا)عيد~', 'يعيد~', 'نعيد~', '(و|ف)?(استعادوا|استعدت|استردت|استعدنا)'],
    loss: ['(ال)?مسروق~', '(و|ف)?سرق~', '(ال)?مفقود~', '(و|ف)?فقد~', '(و|ف)?خسر~', 'خسار~', '(ال)?احتيال~', 'احتال~', 'نصب', '(ال)?ضحي(ة|ه|ا)~', 'ضحايا', '(ال)?محتال~', 'اختفت', '(ل)?(ال)?خداع', 'ضحية'],
    hire: ['(و|ف)?اتصل~', '(ال)?تواصل~', '(و|ف)?تواصلت', 'استأجر~', 'توظيف', '(أ|ا)وص(ي|ى)~', '(أ|ا)نصح~', 'بفضل', 'شكر(ا|اً|ًا)?', 'بمساعدة', 'مساعدة', 'وجدت', 'راسل~'],
    helper: ['(ب|ل)?(ال)?هاكر~', '(ب|ل)?(ال)?مخترق~', '(ال)?قراصنة'],
    rescue: ['(خبير|خبراء|شركة|خدمة|خدمات|فريق|متخصص|وكالة)~ (في )?(استرداد|استعادة|استرجاع) (ال)?(عملات|بيتكوين|أموال|أصول|كريبتو)~', '(خبير|خبراء|فريق)~ (في )?(استعادة|استرداد|استرجاع) (ال)?(أموال|اموال)', 'فريق … (هاكر|مخترقين|قراصنة)', '(خبير|خبراء|شركة|فريق|متخصص|وكالة)~ (في )?(ال)?(استرداد|استعادة|استرجاع|تتبع)~', '(ال)?متسللين', '(أخصائي|اخصائي|خبير|شركة|خدمة)~ … (استرداد|استعادة|الإنعاش|الاسترداد)'],
    praise: ['(اتصل|تواصل) (بهم|معهم|به|بها)', 'الاتصال بهم', '(ممتن|شاكر)~ (إلى الأبد|للغاية|جدا|دائما)', 'معلومات الاتصال'],
  },
  hi: {
    script: '\\p{Script=Devanagari}',
    fix: ['(समस्या|प्रॉब्लम|एरर) … (हल|ठीक) (हो|हु)~', 'ठीक हो (गया|गई)', 'मेरे लिए काम (किया|कर)'],
    same: ['यही (समस्या|एरर|प्रॉब्लम)'], doubt: ['(क्या|यह|ये) … (सुरक्षित|वायरस|असली|सेफ)'],
    run: ['चलाएं', 'चलाएँ', 'चलाओ', 'रन करें', 'रन करो', 'डालें', 'टाइप करें', 'दर्ज करें', 'खोलें'],
    thing: ['कमांड', 'कोड', 'स्क्रिप्ट'], place: ['टर्मिनल', 'पावरशेल', 'कमांड प्रॉम्प्ट'],
    paste: ['पेस्ट करें', 'पेस्ट करो', 'पेस्ट कर'],
    password: ['पासवर्ड'], is: ['है'],
    robot: ['मैं रोबोट नहीं हूं', 'मैं रोबोट नहीं हूँ'],
    alert: ['संदिग्ध (लॉगिन|गतिविधि)', 'गंभीर (सुरक्षा|भेद्यता)~', 'तुरंत अपडेट करें'],
    shield: ['एंटीवायरस', 'डिफेंडर', 'defender'], off: ['बंद करें', 'बंद करो', 'बंद कर'],
    patched: ['(ठीक किया|पैच किया) … (वर्जन|संस्करण)'],
    warn: ['वायरस', 'मैलवेयर', 'खतरनाक', 'धोखा~', '(मत|न) (चलाएं|चलाओ|खोलें)'],
    support: ['(सहायता|सपोर्ट) (पृष्ठ|पेज|टीम|केंद्र|पोर्टल|टिकट)', 'लाइव चैट', 'ग्राहक सेवा'],
    help: ['सहायता', 'सहायता केंद्र'],
    harmless: ['वायरस नहीं'],
    back: ['पुनर्प्राप्त~', 'पुनः प्राप्त~', 'वापस (पा|मिल|प्राप्त|ला|दिला|ले|कर|हासिल)~', 'रिकवर~', 'वसूल~', 'लौटा~', 'वापस मिल~', 'वापस दिला~', 'वापस कर~', 'वापस मिल~'],
    loss: ['चोरी', 'चुरा~', 'खोया', 'खोए', 'खोने', 'खो (दिया|दिए|दी|गया|गए|गई|चुके)', 'धोखा~', 'धोखे~', 'ठग~', 'घोटाल~', 'स्कैम~', 'पीड़ित~', 'गबन', 'शिकार', 'स्कैमर्स'],
    hire: ['संपर्क', 'धन्यवाद', 'शुक्रिया', 'सिफारिश~', 'सिफ़ारिश~', 'मदद', 'सहायता', 'किराए', 'नियुक्त', 'जानकारी दी', 'बताया', 'मिला', 'पाया'],
    helper: ['हैकर~'],
    rescue: ['(क्रिप्टो|क्रिप्टोकरेंसी|बिटकॉइन|फंड|धन) (रिकवरी|पुनर्प्राप्ति) (विशेषज्ञ|एक्सपर्ट|सेवा|कंपनी|फर्म|टीम|एजेंसी)~', '(एथिकल|प्रोफेशनल|पेशेवर|प्रमाणित) हैकर~', '(रिकवरी|साइबर|पुनर्प्राप्ति) (विशेषज्ञ|एक्सपर्ट|कंपनी|फर्म|फर्मों|टीम|एजेंसी)~', '(फर्म|कंपनी) विशेषज्ञ', '(रिकवरी|वसूली|पुनर्प्राप्ति) (विशेषज्ञ|एक्सपर्ट|कंपनी|सेवा|टीम|फर्म)~', '(साइबर~|साइबरस्पेस|साइबर टेक|ट्रस्ट गीक्स) (हैक|टेक|विज़ार्ड|रिकवरी)~', 'विज़ार्ड~', 'हैक (टेक|प्रो|विशेषज्ञ|एक्सपर्ट)', 'हैक(थॉन|ाथॉन) (टेक|तकनीक)', '(एसेट|वेब|फंड) रिकवरी'],
    praise: ['उनसे संपर्क~', '(हमेशा|सदा|बहुत|बेहद) आभारी', 'उनकी संपर्क'],
  },
  // these are written without spaces between words
  zh: {
    script: '\\p{Script=Han}',
    dense: true,
    not: ['不', '没', '沒', '没有', '沒有', '无法', '無法', '未'],
    fix: ['(解决|解決|修复|修復)了(?!(吗|嗎|没))', '已(解决|解決|修复|修復)', '(修|就)好了', '搞定了', '(对|對)我(有用|有效)', '(亲测|親測)(有效|可用)', '(可以|能|即可)(解决|解決|修复|修復)'],
    same: ['(同样|同樣|一样|一樣)的?(问题|問題|错误|錯誤)'], doubt: ['(安全|可信|病毒|木马|木馬|骗局|騙局|官方的?)(吗|嗎|么)', '(是不是|是否)(安全|病毒|木马|木馬|骗局|騙局)'],
    run: ['(运行|運行|执行|執行|输入|輸入|打开|打開|開啟)'],
    thing: ['命令', '指令', '代码', '代碼', '程式碼', '脚本', '腳本'], place: ['终端', '終端', '命令行', '命令提示符', '控制台'],
    ask: ['(运行|運行|执行|執行) ?:'],
    paste: ['粘贴', '貼上', '粘貼', '黏贴', '(贴|貼)(到|在|进|進)'],
    password: ['(?<!默认|默認|预设|登录|登陆|登錄|登入|初始|用户|帐号|账号|数据库|管理员?|后台|root|admin)(密码|密碼)', '解压码', '解壓碼'], is: ['是', '为', '為'],
    robot: ['我不是(机器人|機器人)', '(确认|確認|验证|驗證)(您|你)(是|不是)(真人|人类|人類|机器人|機器人)'],
    alert: ['(异常|異常|可疑|未经授权的?)(登录|登入|登陆|活动|活動|访问)', '(严重|嚴重|高危|紧急|緊急)(安全)?(漏洞|更新)', '(账号|账户|帳號|帳戶)(已|将|將)?被(封|锁|鎖|停用|删除|冻结)', '立即(更新|升级|升級)'],
    shield: ['杀毒软件', '殺毒軟體', '防毒軟體', '防毒软件', 'defender', '实时保护', '即時保護'], off: ['关闭', '關閉', '禁用', '停用', '关掉', '關掉'],
    patched: ['(修复|修復|修正|补丁|破解|修改)版', '(修复|修復|修正|修改)(后|後|过|過)的?(版本|文件|安装包)'],
    warn: ['(?<!杀|防|殺)病毒', '木马', '木馬', '恶意', '惡意', '骗', '騙', '钓鱼', '釣魚', '(不要|别|勿|切勿)(运行|運行|执行|執行|点击|點擊|下载|下載)'],
    support: ['(在线|在線|人工|官方|联系|聯繫|聯絡)(客服|支持|支援)', '(支持|支援|客服|帮助|幫助)(页面|頁面|团队|團隊|中心|人员|人員|专员|門戶|门户)', '(实时|即時|在线|在線)聊天'],
    help: ['(在线|在線|官方)?客服', '(帮助|幫助|支持|支援|客服)中心', '(技术|技術|官方)(支持|支援)'],
    harmless: ['(不是|没有|沒有|无|無) ?(恶意|惡意|病毒|木马|木馬)'],
    back: ['找回', '追回', '追讨', '追討', '挽回', '(拿|要|取)回', '恢复', '恢復', '復原', '(拿|要|回|退)回(来|來|了)', '都回来了', '退还', '退還', '收回', '退还', '重新获得'],
    loss: ['被盗', '被盜', '被偷', '盗走', '盜走', '丢失', '丟失', '遗失', '遺失', '(被|受)?骗', '(被|受)?騙', '损失', '損失', '诈骗', '詐騙', '受害', '没了', '沒了', '套牢'],
    hire: ['联系', '聯繫', '聯絡', '咨询', '諮詢', '雇佣', '僱用', '聘请', '聘請', '推荐', '推薦', '感谢', '感謝', '多亏', '多虧', '帮助', '幫助', '帮我', '幫我', '找到了'],
    helper: ['黑客', '駭客'],
    rescue: ['(加密货币|加密貨幣|比特币|比特幣|虚拟货币|虛擬貨幣|虚拟币|虛擬幣|数字货币|数字资产|资金|資金|资产|資產)(追回|找回|恢复|恢復|追讨)(专家|專家|团队|團隊|公司|服务|服務|机构|機構)', '(专业|專業|正规|正規|白帽)(的)?(黑客|駭客)', '(黑客|駭客)(团队|團隊)', '(追回|找回|恢复|恢復|追踪|追蹤|追讨)(专家|專家|团队|團隊|公司|机构|機構)', '(康复|康復|恢复|恢復|找回)(专家|專家|公司|机构|專員)'],
    praise: ['(联系|聯繫|聯絡|咨询)(他们|他們|她们)', '(永远|永遠|非常|十分)感激', '(他们|他們)的(联系|聯繫|聯絡)'],
  },
  ja: {
    script: '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}',
    dense: true,
    fix: ['(直|治)(った|りました)', '解決(しました|した|できました|します|できます)', 'うまくいきました', '(動く|直る)ようになりました'],
    same: ['同じ(問題|エラー|症状|現象)'], doubt: ['(安全|ウイルス|マルウェア|詐欺|公式)(です|でしょう|なの)?か'],
    run: ['実行(して|する|すれば|すると)', '入力(して|する|すれば)', '開いて'],
    thing: ['コマンド', 'コード', 'スクリプト'], place: ['ターミナル', 'コマンドプロンプト', 'コンソール', 'パワーシェル'],
    paste: ['(貼り付け|貼付け|ペースト)(?!(ない|しない))', 'コピペ'],
    password: ['(?<!初期|ログイン|管理者|既定の|デフォルト)パスワード'], is: ['は'],
    robot: ['(私は)?ロボットではありません', '人間であることを(確認|証明)'],
    alert: ['不(審|正)な(ログイン|アクセス|アクティビティ)', '(緊急|重大)(の|な)?(セキュリティ)?(アップデート|更新|脆弱性)', 'アカウントが(停止|ロック|削除)'],
    shield: ['ウイルス対策', 'アンチウイルス', 'defender', 'セキュリティソフト', 'リアルタイム保護'], off: ['無効', 'オフに', '停止し'],
    patched: ['修正版', 'パッチ版', 'パッチ済み', '改造版'],
    warn: ['(?<!アンチ)ウイルス(?!対策)', 'マルウェア', '詐欺', 'トロイの木馬', '悪意', 'フィッシング', '(実行|クリック|ダウンロード|インストール)しないで'],
    support: ['サポート(ページ|チーム|センター|窓口|デスク|担当)', 'ライブチャット', 'カスタマー ?(サポート|サービス)', 'ヘルプ(センター|デスク)'],
    help: ['(公式)?サポート', 'サポートセンター', 'ヘルプセンター'],
    harmless: ['(ウイルス|マルウェア)(では|じゃ)(ない|ありません|なく)'],
    back: ['取り戻', '取戻', '回収', '返金', '奪還', '復旧', '戻って(き|来)', '戻りました', '回復', 'お金を返'],
    loss: ['盗まれ', '盗難', '失っ', '失い', '失った', '紛失', '騙さ', 'だまさ', '詐欺', '被害', 'なくな(った|って|り)'],
    hire: ['連絡', '依頼', '雇', 'お勧め', 'おすすめ', '推薦', '紹介', 'おかげ', '感謝', '助け', '見つけ', '相談'],
    helper: ['ハッカー'],
    rescue: ['(仮想通貨|暗号資産|暗号通貨|ビットコイン|資金|資産)(の)?(回収|リカバリー|復旧|奪還)(の)?(専門家|サービス|会社|業者|チーム)', 'ハッカー(チーム|集団)', '(ホワイト|プロの|優秀な)ハッカー', '(回収|リカバリー|復旧|追跡)(の)?(専門家|会社|業者|チーム|エージェント)', '(回復|復旧|回収|リカバリー)(の)?(専門家|会社|スペシャリスト|エキスパート)', '(サイバー|サイバーフォース|フォース|アセット|ウィザード|ハック|ハッカー|ウェブ)・?リカバリー', 'ウィザード'],
    praise: ['(彼ら|彼女ら)に(連絡|相談)', '遠慮なく(ご)?連絡', '永遠に感謝', '(ご)?連絡先は', 'まで(ご)?連絡'],
  },
  ko: {
    script: '\\p{Script=Hangul}',
    dense: true,
    not: ['(?<!\\p{L})(안|못) ?'],
    fix: ['해결(됐|되었|됨|했|됩니다|되네|돼요)', '고쳐졌', '고쳤', '잘 (됩니다|되네요|돼요)'],
    same: ['(같은|동일한) (문제|오류|에러|증상)'], doubt: ['(안전한가|안전한 ?거|바이러스인가|악성코드인가|믿어도)'],
    run: ['실행 ?(하세요|하시|해 ?보|해 ?주|하면|하고)', '입력 ?(하세요|하시|해 ?보|해 ?주|하면|하고)', '사용하세요', '열고'],
    thing: ['명령', '코드', '스크립트'], place: ['터미널', '명령 ?프롬프트', '파워(셸|쉘)', '콘솔'],
    paste: ['붙여 ?넣(?!지)', '복붙'],
    password: ['(?<!초기 ?|로그인 ?|기본 ?|관리자 ?)(비밀번호|비번|암호)'], is: ['는', '은'],
    robot: ['로봇이 아닙니다', '사람인지 확인'],
    alert: ['(의심스러운|비정상적인|무단) (로그인|활동|접근)', '(긴급|심각한|치명적인) (보안 ?)?(업데이트|패치|취약점)', '계정이 … (정지|잠금|삭제)'],
    shield: ['백신', '디펜더', '실시간 보호', 'defender'], off: ['끄', '비활성화', '중지'],
    patched: ['(수정|패치)(된|한)? ?(버전|버젼|파일|빌드)', '패치판'],
    warn: ['(?<!안티)바이러스', '악성', '멀웨어', '피싱', '트로이', '사기(입니다|예요|꾼|글)', '(실행|클릭|다운로드|설치)하지 ?마'],
    support: ['(고객|기술) ?(지원|센터)', '지원 ?(페이지|팀|센터|포털|티켓)', '(실시간|라이브) ?(채팅|상담)', '상담원'],
    help: ['고객 ?센터', '고객 ?지원', '지원 ?센터'],
    harmless: ['(바이러스|악성 ?코드|악성)(가|는|은)? ?(아니|아닙|없)'],
    back: ['되찾', '회수', '환수', '복구', '돌려 ?받', '회복', '돌려 ?(받|줬|주)'],
    loss: ['도난', '훔', '도둑', '잃', '분실', '사기', '해킹당', '해킹 ?피해', '피해자', '희생', '사라졌'],
    hire: ['연락', '문의', '고용', '추천', '덕분', '감사', '도움', '소개', '찾았', '의뢰'],
    helper: ['해커'],
    rescue: ['(암호화폐|가상화폐|가상자산|비트코인|코인|자금|자산) ?(복구|회수|환수) ?(전문가|업체|서비스|회사|팀|기관)', '(화이트|전문|윤리적) ?해커', '해커 ?(팀|그룹)', '(복구|회수|추적|사이버) ?(전문가|업체|회사|팀|기관)', '(회복|복구) ?(전문가|회사|팀|업체)', '(사이버|위저드|마법사|해커|해킹) ?(테크|복구|리커버리)', '자산 ?복구'],
    praise: ['(그들|그분들)(에게|께) ?연락', '(영원히|진심으로|매우) ?감사', '그들의 ?연락처'],
  },
};

/** Drops accents and capitals. Keeps ё, が and 한 usable, since the phrases go through it too. */
const bare = (s) => s.replace(/[‘’]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
  .replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss');

const START = '(?<![\\p{L}\\p{M}\\p{N}_])';
const END = '(?![\\p{L}\\p{M}\\p{N}_])';
// "nothing helped until this fixed it" is a claim again, and "no problem" is no complaint
const TURN = 'pero|hasta|excepto|salvo|mas|ate|exceto|mais|jusqu|sauf|aber|bis|ausser|sondern|ma|finche|tranne|ale|dopoki|oprocz|tapi|sampai|kecuali|nhưng|cho|trừ|لكن|حتى|إلا';
const NO_WORRY = '(?:problem|fehler|error|erro|sorge|souci|dout|doubt|duda|duvid|dubbi|ide|ahnung|wunder|virus|malware|triche|falla)\\p{L}{0,8}';
const ANYWHERE = ['powershell', 'cmd', 'terminal'];

function compile(language) {
  const { dense, accents } = language;
  const gap = `[^\\n]{0,${dense ? 15 : 40}}?`;
  const any = (key, extra = []) => {
    const list = [...(language[key] ?? []), ...(language[key] ? extra : [])]
      .map((p) => (accents ? p.replace(/[‘’]/g, "'") : bare(p)).replace(/\((?!\?)/g, '(?:')
        .replace(/ … /g, `\\s${gap}(?<!\\S)`).replace(/ \?/g, '\\s?').replace(/ (?!\?)/g, '\\s{1,3}').replace(/~/g, '[\\p{L}\\p{M}]{0,12}'));
    return list.length ? (dense ? `(?:${list.join('|')})` : `${START}(?:${list.join('|')})${END}`) : null;
  };
  const near = (a, b, between = gap) => (a && b ? `${a}${between}${b}|${b}${between}${a}` : null);
  const run = any('run');
  const paste = any('paste');
  const place = any('place', ANYWHERE);
  const password = any('password');
  const amid = any('amid');
  const late = any('late');
  const is = (language.is ?? []).map((w) => (accents ? w : bare(w))).join('|');
  return {
    fix: any('fix'),
    not: language.not && `${any('not')}${dense ? '' : '[^\\S\\n]{1,3}'}${amid ? `(?:${amid}[^\\S\\n]{1,3}){0,3}` : ''}$`,
    none: language.none && `${any('none')}(?![^\\S\\n]{1,3}(?:${NO_WORRY}))(?:[^\\S\\n]{1,3}(?!(?:${TURN})${END})[\\p{L}\\p{M}']{1,20}){0,5}[^\\S\\n]{1,3}(?:n')?$`,
    // "nicht nur" and "pas mal" are no complaints
    late: late && `^[^\\S\\n]{1,3}(?:(?!(?:und|et|mais|aber)${END})[\\p{L}\\p{M}]{1,12}[^\\S\\n]{1,3}){0,4}?${late}(?![^\\S\\n]{1,3}(?:nur|mal|de)${END})`,
    same: any('same'),
    doubt: language.doubt && `${any('doubt')}[^\\n]{0,30}?${dense ? '(?:[?？。]|$)' : '[?？؟]'}`,
    run: [near(run, any('thing')), near(run, place), near(paste, any('thing')), any('ask')].filter(Boolean).join('|'),
    paste: near(paste, place),
    // a password that starts with $ or < is a placeholder
    password: password && `${password}\\s{0,3}(?::|-\\s${is ? `|(?:${is})${dense ? '' : '\\s'}\\s{0,3}:?` : ''})[\\s*_\`]{0,4}(?![!$<{(*[])\\S`,
    robot: any('robot'), alert: any('alert'), shield: any('shield'), off: near(any('off'), any('shield')),
    patched: any('patched'), warn: any('warn'), harmless: any('harmless'), support: any('support'),
    // Someone's coins are gone and come back. The two words can stand anywhere, but in the same language.
    lostCoins: `^(?=[^]*?${any('back')})(?=[^]*?${any('loss')})`,
    backOrLoss: `${any('back')}|${any('loss')}`,
    rescuer: `${near(any('hire'), any('helper'), gap.replace('\\n', '\\n.!?。！？'))}|${any('rescue')}|${any('praise')}`, // both in one sentence
    help: language.help && `^[\\s*_]{0,4}${any('help')}[\\s*_]{0,4}$`,
  };
}

// Compiling all of this takes a third of a second, which a reader would notice in the browser. So each pattern is made when it is
// needed, and only for the languages whose letters are in the text. The others could not match anyway.
const SOURCES = {};
const sourceOf = (name, what) => (SOURCES[name] ??= compile(LANGUAGES[name]))[what];
const names = Object.keys(LANGUAGES);
const GROUPS = { accents: names.filter((n) => LANGUAGES[n].accents), bare: names.filter((n) => !LANGUAGES[n].accents) };
const HAS = Object.fromEntries(names.filter((n) => LANGUAGES[n].script).map((n) => [n, new RegExp(`[${LANGUAGES[n].script}]`, 'u')]));
// The letters, marks and digits of every alphabet above. Compiling \p{L} takes fifty times as long as this list.
export const LETTERS = 'A-Za-zªµºÀ-ÖØ-öø-ɏ\\u0300-\\u036f\\u1e00-\\u1eff' + '\\u0400-\\u0481\\u0483-\\u052f' // Latin with its accents and Vietnamese, Cyrillic
  + '\\u0610-\\u061a\\u0620-\\u065f\\u066e-\\u06d3\\u06d5-\\u06dc\\u06df-\\u06e8\\u06ea-\\u06ef\\u06fa-\\u06fc\\u06ff' // Arabic
  + '\\u0900-\\u0963\\u0971-\\u097f' // Devanagari
  + '\\u3005\\u3006\\u3041-\\u3096\\u3099\\u309a\\u309d-\\u309f\\u30a1-\\u30fa\\u30fc-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uac00-\\ud7a3'; // Japanese, Chinese, Korean
export const DIGITS = '0-9²³¹¼-¾\\u0660-\\u0669\\u06f0-\\u06f9\\u0966-\\u096f\\u3007';
const LATIN = /^[\u0000-\u024f]*$/;
// Letters of any other alphabet, such as Greek or Thai, are in no phrase. One of them would need \p{L} for the whole text,
// ten times as slow, so each is replaced by one letter that is in the list and in no phrase either.
const OTHER_LETTER = new RegExp(`(?![${LETTERS}${DIGITS}])[\\p{L}\\p{M}]`, 'gu');
const OTHER_DIGIT = new RegExp(`(?![${LETTERS}${DIGITS}])\\p{N}`, 'gu');
const usual = (t) => (LATIN.test(t) ? t : t.replace(OTHER_LETTER, 'ª').replace(OTHER_DIGIT, '²'));
const ACCENT = /[^\u0000-\u007f]/;
let plainChoice; // what choose() finds for a text without accents, which is nearly every line
const made = new Map();

function choose(group, t) {
  if (group === 'accents' && !ACCENT.test(t)) return null;
  const latin = LATIN.test(t);
  let list = GROUPS[group].filter((n) => !HAS[n] || (!latin && HAS[n].test(t)));
  // a text in many scripts gets all of them, or the number of combinations would have no end
  if (new Set(list.map((n) => LANGUAGES[n].script)).size > 3) list = GROUPS[group];
  return { list, key: `${group} ${list}` };
}

function pattern({ list, key }, what, flags) {
  const id = `${key} ${what} ${flags}`;
  if (!made.has(id)) {
    const source = list.map((n) => sourceOf(n, what)).filter(Boolean).join('|');
    made.set(id, source ? new RegExp(source.replaceAll('\\p{L}\\p{M}', LETTERS).replaceAll('\\p{N}', DIGITS), flags) : null);
  }
  return made.get(id);
}

/** "Did this help anyone?" asks, and "it helped, right?" does not. Takes what follows the phrase. */
export const isAsked = (rest) => /^[^,.;:!?؟。．，、；：！？،؛।\n]{0,60}[?？؟]/.test(rest);

/** Does the text say this in one of the languages above? `what` is fix, run, paste and so on. */
export function says(what, text) {
  // "it did not work" and "did it work?" are no claim that it did
  const claimed = (chosen, t) => {
    const fix = pattern(chosen, 'fix', 'gu');
    const [not, none, late] = ['not', 'none', 'late'].map((x) => pattern(chosen, x, 'u'));
    const denied = (before) => not?.test(before) || none?.test(before);
    for (const m of t.matchAll(fix)) {
      const end = m.index + m[0].length;
      if (!denied(t.slice(Math.max(0, m.index - 120), m.index)) && !denied(m[0].replace(/\S+$/, '')) && !late?.test(t.slice(end, end + 80)) && !isAsked(t.slice(end, end + 80))) return true;
    }
    return false;
  };
  // "do not run this command" is not a request to run it
  const request = what === 'run' || what === 'paste';
  const found = (group, t, chosen = choose(group, t)) => {
    if (!chosen) return false;
    if (what === 'fix') return claimed(chosen, t);
    // asked for each line, and hardly a line names an antivirus
    if (what === 'off' && !pattern(chosen, 'shield', 'u')?.test(t)) return false;
    const all = request ? t.replace(pattern(chosen, 'warn', 'gu'), ' ') : t;
    return !!pattern(chosen, what, 'u')?.test(all);
  };
  if (!ACCENT.test(text)) return found('bare', text.toLowerCase(), (plainChoice ??= choose('bare', '')));
  // some programs write é as an e with a sign behind it, and the phrases have it in one
  const lower = usual(text.replace(/ʼ/g, "'").normalize('NFC').toLowerCase());
  return found('accents', lower) || found('bare', usual(bare(lower)));
}
