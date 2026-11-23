// Списки случайных слов для режимов «Время» и «Слова» (без смысловой связи).
// Локальный тип, чтобы не создавать цикл импорта с ./texts.

type WordLang = 'ru' | 'en'

const RU_WORDS = `
дом год время день рука слово город вода место часть глаз голос лес берег ветер окно
дорога книга школа улица песня шаг путь жизнь работа мысль тень свет огонь камень молоко
хлеб чай сад поле небо туман птица рыба кошка собака конь мост ночь утро вечер зима весна
лето осень снег дождь трава цветок листок ключ замок стол стул дверь пол стена крыша комната
кухня чашка ложка нож сумка шапка платье рубашка ботинок перчатка зонт деньги рынок магазин
вокзал поезд машина колесо корабль лодка парус море остров гора долина холм пещера друг
человек мама папа брат сестра сын дочь семья народ страна мир история ответ вопрос причина
результат случай пример час минута неделя месяц сказка игра письмо газета карта план проект
задача пауза звук запах вкус цвет форма размер вес сила воздух тепло холод радость страх
надежда память сон идти говорить думать смотреть слушать читать писать видеть знать держать
менять искать находить строить помнить любить нести решать учить играть жить ждать начать
бежать прыгать петь смеяться молчать лететь плыть падать расти спать пить гулять рисовать
считать терять делать давать брать открывать закрывать входить выходить стоять сидеть лежать
тянуть толкать бросать ловить мыть варить резать собирать хранить беречь купить продать
узнать понять забыть вспомнить объяснить ответить спросить позвать дойти прийти уйти тихий
быстрый большой малый новый старый яркий мягкий тёплый холодный длинный короткий густой
чистый тёмный светлый добрый острый гладкий круглый честный смелый умный простой сильный
слабый высокий низкий широкий узкий далёкий близкий весёлый грустный пустой полный цветной
сладкий солёный кислый горячий свежий ровный точный резкий плавный живой верный летний зимний
утренний вечерний красивый важный нужный лёгкий трудный медленный пушистый
ветка корень кора пыль грязь лужа озеро река ручей водопад болото степь скала ущелье облако радуга молния гром иней роса буря солнце луна звезда планета космос ракета самолёт велосипед телефон экран клавиша палец ладонь локоть плечо спина голова сердце лицо нос рот губа зуб волос шея нога колено кость ошибка скорость точность тренировка ритм темп привычка терпение внимание
`

const EN_WORDS = `
about after again air all almost also always among another answer any anyone area around away
back bad bag ball band bank bar base basic bath bear beat beauty bed beer before began begin
behind being believe below best better between big bird birth bit black blank blind block blood
blow blue board boat body bone book born both bottom bound box boy brain branch bread break
breath bridge bright bring broad broken brother brown brush build burn business busy buy cake
call calm camp can candle cap car card care carry case cash cat catch cause cell chair chance
change charge check chest chief child choice choose circle city claim class clean clear clever
climb clock close cloud coat coast cold collect color come common copy corn corner correct cost
cotton could count country couple course cover cow crack craft crash cream create crew cross
crowd crown cry cup cut dance dark data date dawn day deal dear debt deep desk detail dig dinner
dirt dish dog door double doubt down draw dream dress drink drive drop drum dry duck dust duty
each ear earth east easy eat edge egg eight either elbow empty end enemy energy engine enjoy
enough enter equal error even evening event ever every exact exam example excuse exit expect
eye face fact fail fair fall false family famous far farm fast fat father fault fear feed feel
fence few field fight figure fill film final find fine finger finish fire firm fish fit five
flag flat flash flesh float flood floor flour flow flower fly focus fold follow food foot force
forest forget fork form fort found four frame free fresh friend front fruit fuel full fun funny
fur gain game garden gas gate gather gave gear gift girl give glad glass glove goal gold good
grab grade grain grand grass grave gray great green grew grip ground group grow guard guess guest
guide habit hair half hall hand happy hard hat have head heal heap hear heart heat heavy help
hero hide high hill hip hire hold hole holy home honey hook hope horn horse hot hour house huge
human hunt hurry husband ice idea idle inch inner iron island item jacket jar jeans jewel join
joke juice jump jury just keep key kick kid kind king kiss kit kite knee knife knock know lab
lady lake lamp land lap large last late laugh lawn lay lead leaf lean learn leave left leg lend
less lesson letter level lie life lift light like lime line lion lip list listen little live load
loan local lock long look loop loose lord lose loud love low luck lump lunch lung machine mad
magic mail main make male mall many map march mark market mask mass master match mate math meal
meat medal meet melt member memory mental menu metal method middle milk mind mine mint minute
mirror miss mix model modern moment money monkey month mood moon moral more morning most mother
motor mountain mouse mouth move movie much mud music must nail name narrow nation natural near
neck need needle nerve nest net never news next nice night nine noble noise none noon nose note
nothing notice novel number nurse nut oak oat ocean offer office often oil old olive once one
onion open order other ounce outer oven over owl own pace pack page pain paint pair pale palm pan
paper parent park part party pass past paste path pause pay peace peach pear pen people pepper
period permit person phone photo pick piece pig pile pill pilot pin pink pipe pit place plain
plan plant plate play plenty plot plus pocket poem point pole police pond pool poor pop port pose
post pot pour power press price pride prince print prize proof proud prove pull pump punch pupil
pure push quick quiet quilt quit quite race rail rain raise range rapid rare rate raw reach read
ready real record red reed rest rice rich ride ring rise risk river road rock rod roll roof room
root rope rose rough round route row royal rub rude rule run rush rust sack safe sail salad salt
same sand save say scale scene school score sea seat second secret seed seem sell send sense serve
set seven shade shadow shake shape share sharp shed sheep sheet shelf shell shield shift shine
ship shirt shock shoe shoot shop shore short shot shout show shut sick side sight sign silk silver
simple sing sink sir sister sit six size skin skip sky slab sleep slice slide slip slow small
smart smell smile smoke snake snow soap social sock soft soil soldier some son song soon sort
soul sound soup south space spare speak spear speed spell spend spill spin spirit split spoil
spoon sport spot spray spread spring square stab stack staff stage stair stamp stand star stare
start state stay steak steal steam steel step stick still stock stone stool stop store storm
story stove straight strange straw stream street stress stretch strike string strip stroke strong
study stuff style sugar suit summer sun super sure surf swallow swamp swear sweat sweep sweet
swim swing switch sword table tail take tale talk tall tank tap tape target task taste tea teach
team tear tell ten tent term test text than thank that thick thin thing think third thirty this
thorn those three throat throw thumb tide tie tiger tight tile till timber tin tiny tip tire
title toast today toe together toilet told tomb tone tongue tool tooth top torch total touch
tough tour towel tower town toy trace track trade trail train trap travel tray tree trend trial
trick trip trout truck true trunk trust truth try tube tune turn twelve twenty twice twin twist
type ugly uncle under union unit upper upset urban usual valley value van vast vein venue verb
verse very vessel vest vet video view village vine visit voice vote wage wait wake walk wall
want warm warn wash waste watch water wave way weak wealth wear weather web wedding weed week
weight weird welcome well west wet whale wheat wheel whip while whisper white whole wide wife
wild will win wind window wine wing winter wire wise wish witch with wolf woman wonder wood wool
word work world worm worry worse worst worth wrap wrist write wrong yard year yell yellow yes
yet yield young youth zone
`

function parse(src: string): string[] {
  return src.trim().split(/\s+/)
}

export const WORDS: Record<WordLang, string[]> = {
  ru: parse(RU_WORDS),
  en: parse(EN_WORDS),
}
