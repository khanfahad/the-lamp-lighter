// story.js — every word on screen. The history follows the fact-check; the sources page says where each thing is written.
// at = seconds after the lamp is lit, d = seconds on screen
export const INTRO=[
  {at:1.2,d:10,s:'In 1286 a sultan’s deed listed what his hospital in Cairo must buy for the sick: sweet-smelling plants, cups, fans for the heat, and lamps, and oil to light them.'},
  {at:12.0,d:9.5,s:'It names the doctors, the syrup cooks and the attendants. It never says who lit the lamps. Tonight, it’s you.'}];
export const STOPS=[
  {id:'gate',name:'The gate',grp:[0],scr:'gate',view:[1.45,16.3],beats:[
    {at:2.6,d:10,s:'The deed opened the hospital to sick Muslims: men and women, rich and poor, local and stranger. It asked for no payment.'},
    {at:13.6,d:11,s:'The poor could stay until they were cured. “I have endowed this,” the sultan is reported to have said, “for my equals and for those below me.”'}]},
  {id:'court',name:'The court',grp:[1,2],view:[-.5,4.75],beats:[
    {at:4.0,d:8.5,s:'Then the water. Ibn Sina wrote that the murmur of water and the rustle of trees bring sleep.'},
    {at:14.0,d:10.5,s:'A traveller to the hospital in Edirne reported that in spring the patients were given flowers to smell. Some of them, he adds, ate the flowers.'}]},
  {id:'whispers',name:'The guest',grp:[6],scr:'whispers',view:[.15,8.75],far:[.1,6.6],beats:[
    {at:2.4,d:10,s:'Damascus, about 1428. A Persian scholar saw how well the hospital fed its patients. To test the place, he pretended to be ill.'},
    {at:13.4,d:11,s:'The chief physician felt his pulse, and understood. He prescribed fattened chicken, sweets and fruit.'},
    {at:38.8,d:12,s:'After three days he sent a note: a guest does not stay longer than three days.'}]},
  {id:'library',name:'The books',grp:[5],scr:'library',beats:[
    {at:2.6,d:11,s:'Al-Balkhi, who died in 934, wrote one book for bodies and souls. There are two kinds of sadness, he says: one whose cause you know, and one whose cause you don’t.'},
    {at:15.0,d:11.5,s:'While you are well, he advised, gather helpful thoughts and keep them, the way a careful person stores medicines for a day when no doctor is near.'}]},
  {id:'pharmacy',name:'The medicines',grp:[4],scr:'pharmacy',beats:[
    {at:2.6,d:8.5,s:'Cairo’s deed paid people to cook the syrups and prepare the medicines.'},
    {at:12.4,d:9.5,s:'In Damascus, people said the hospital’s fire had never gone out since the day it was built.'}]},
  {id:'music',name:'The musicians',grp:[3],scr:'music',view:[.95,-10.1],far:[.6,-7.2],beats:[
    {at:3.4,d:10,s:'Around 1500 a Cairo historian wrote that four lute players came to the hospital every night, to sit up with the sick.'},
    {at:15.5,d:10,s:'In the 1650s Evliya Çelebi wrote that ten singers and musicians came to the hospital in Edirne three times a week.'}]},
  {id:'quiet',name:'The quiet hall',grp:[7],scr:'quiet',view:[17.95,2.05],beats:[
    {at:3.4,d:9.5,s:'Cairo’s deed is strict about the doctors. They must spend every night in the hospital, together or in turns.'},
    {at:14.4,d:12.5,s:'Keep a hand on the pulse, wrote Ibn Sina, and repeat many names. The name that makes it falter, again and again, is the beloved’s. “We have tried this,” he adds.'},
    {at:28.6,d:11,s:'Stay a while if you like. Breathe with the light.'}]},
  {id:'roof',name:'The roof',grp:[8],view:[18.2,-8.2],beats:[
    {at:3.0,d:12.5,s:'In Fez, ten muezzins took turns chanting through the last five hours of the night, so that the sick who couldn’t sleep had company. People called them the companions of the sick.'},
    {at:17.0,d:9.5,s:'A thousand years ago, writers in Iraq described a melody used in hospitals just before dawn, to ease pain.'},
    {at:28.0,d:7.5,s:'That melody is lost. This one was made up tonight.'}]}];
// by daylight every room has one more line: what is left of the real ones today
export const NOW={
  roof:'The companions of the sick were still chanting over Fez in 1903, when a French visitor described them.',
  quiet:'Cairo’s rule about the doctors still holds. Somewhere near you, one of them has been awake all night.',
  music:'The hospital in Edirne is a museum of health now. Nearly 160,000 people went to see it in 2025.',
  pharmacy:'A medicine jar in a museum in Doha still carries the name of the hospital in Damascus on its neck.',
  library:'Only two old copies of al-Balkhi’s book are known. A scholar came across them in Istanbul, and published the first in 1984.',
  whispers:'The hospital where he pretended to be ill still stands in Damascus. It is a museum of medicine now.',
  court:'Aleppo’s hospital had three courts, with a fountain in each. It took in patients until the early 1900s.',
  gate:'The sultan’s hospital in Cairo is still a hospital. Today it treats people’s eyes.' };
export const OUT='Good morning.';
export const STARS=[{at:.8,d:9.5,s:'Before you light the last one, look up. Many stars still have their Arabic names.'}];
export const DAWN={ turn:'Turn around.', clothes:'In Cairo, whoever got well was given clothes to go home in.', stay:'And somebody filled the lamps again, for whoever came next.' };
export const END={ a:'This building never stood anywhere. Its parts did.', b:'For everyone who keeps a light on for someone else.' };

const src=(t,b,r)=>`<h3>${t}</h3><p>${b}</p>${r?`<p class="ref">${r}</p>`:''}`, a=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
export const SOURCES=[
  '<h2>What is true here</h2>',
  '<p>The building is imagined. I put it together from real ones: the hospitals of Nur al-Din in Damascus (about 1154), Qalawun in Cairo (1284), Arghun al-Kamili in Aleppo (1354) and Bayezid II in Edirne (1488). The word for a hospital was <i>bimaristan</i>. <span lang="ar" dir="rtl">الوقّاد</span>, <i>al-waqqad</i>, is the one who lights the lamps.</p><p>Every line of history on the way was checked against a source. Translations are plain working ones.</p>',
  src('The deed, the lamps and the oil','The deed of Qalawun’s hospital pays for «<span lang="ar" dir="rtl">سرج وقناديل وزيت للوقود عليهم</span>», “lamps and lanterns, and oil for lighting for them”. It names no lamplighter, so you are invented. A deed of 1325 for a Sufi lodge near Cairo does pay two men to light, fill, put out and wipe the lamps.','The deed is printed in Ibn Habib, <i>Tadhkirat al-nabih</i>, ed. M. M. Amin (Cairo, 1976), vol. 1, pp. 358–367. '+a('https://archive.org/details/Tazkerat_Nabeh','Scan')+'. See also Linda Northrup, <i>Mamluk Studies Review</i> 5 (2001), '+a('https://knowledge.uchicago.edu/record/1021','free to read')+'.'),
  src('Who was let in','The same deed bars Jews and Christians, both as patients and as staff. A well-known English version of it promises care to everyone, whatever their faith. That is a modern paraphrase, and on this point it is wrong. Other hospitals of the time did take patients of different religions.','Deed, pp. 359 and 367. The sultan’s words are reported by al-Nuwayri, who ran the hospital from 1304 to 1308: '+a('https://shamela.ws/book/10283/12164','Arabic text')+'.'),
  src('Clothes to go home in','The deed promises clothing to whoever recovers, as far as the money allows. In Marrakesh a poor patient was given money to live on until they could work.','Deed, p. 367. Al-Marrakushi, <i>al-Mu‘jib</i> (1224), '+a('https://shamela.ws/book/8559/219','Arabic text')+'.'),
  src('Water, trees and flowers','Ibn Sina gives this as general advice about sleep, not about hospitals. Many modern articles say hospital fountains were built to calm patients with their sound. I found no source from the time that says so. The flowers are from Evliya Çelebi, who visited Edirne in the 1650s. The same passage has patients in chains, and beaten. It was not all gentle.','Ibn Sina, <i>Canon</i>, book 3, on wakefulness. Evliya, <i>Seyahatname</i>, book 3, quoted by Z. Çağımlar (2017), '+a('https://dergipark.org.tr/tr/download/article-file/398091','pp. 313–315')+'.'),
  src('The guest who pretended','The author says the scholar was his own travelling companion. He gives the sense of the note, not its exact words.','Khalil al-Zahiri, <i>Zubdat kashf al-mamalik</i>, ed. Ravaisse (Paris, 1894), pp. 44–45. '+a('https://archive.org/details/kitbzubdatkashfa00ibns','Scan')+'.'),
  src('The fire that never went out','A saying, and both writers who pass it on call it one. Ibn Kathir adds, “God knows best.”','Al-Zahiri, p. 45, and Ibn Kathir, <i>al-Bidaya wa’l-nihaya</i>.'),
  src('Al-Balkhi on sadness','He traces the sadness with no known cause to the body, and treats it with diet and medicine along with kind talk, company and pleasant things to listen to.','<i>Masalih al-abdan wa’l-anfus</i>. English: Malik Badri, <i>Abu Zayd al-Balkhi’s Sustenance of the Soul</i> (2013), pp. 36 and 50–51.'),
  src('The musicians','Both reports are by writers, not in the hospitals’ deeds. The surviving deeds of Cairo and Edirne don’t mention musicians. A physician of the 1600s says the music in Edirne was given up because it had become entertainment and disturbed some patients.','Ibn Iyas, <i>Bada’i‘ al-zuhur</i>, vol. 1, part 1, p. 353: '+a('https://shamela.ws/book/30059/361','Arabic text')+'. Evliya, as above. Semavi Eyice on Edirne: '+a('https://islamansiklopedisi.org.tr/beyazit-ii-camii-ve-kulliyesi--edirne','in Turkish')+'. Nil Sarı, '+a('https://muslimheritage.com/ottoman-music-therapy/','Ottoman Music Therapy')+'.'),
  src('The doctors, and the pulse','“They must spend every night in the hospital, together or in turns” is from Cairo’s deed. The pulse is from Ibn Sina’s chapter on love, where he says he tried it himself. The famous tale of the prince of Gurgan is a later story and is not in his book.','Deed, p. 366. Ibn Sina, <i>Canon</i>, book 3, on love.'),
  src('The companions of the sick','They chanted from the minaret of the Qarawiyyin mosque, for the sick of the whole city. The founder is said to have felt how lonely the night was when he was ill himself. It was still going on in 1903.','Eugène Aubin, <i>Le Maroc d’aujourd’hui</i> (1904).'),
  src('The melody before dawn','“It lightened the pain of illness”, the Brethren of Purity wrote in the 900s. They name no hospital and wrote down no notes. The one you heard on the roof is made up by this page, differently each time.','<i>On Music</i>, Cairo edition of 1928, vol. 1, p. 136. '+a('https://archive.org/details/AAlexandrina-145864','Scan')+'.'),
  src('What is left','The hospital that carries Qalawun’s name today is a public eye hospital. Nur al-Din’s in Damascus is a museum. Arghun’s in Aleppo became one too, and was later damaged in the war. The museum in Doha says its jar, from the 1300s, was “probably” made for the hospital in Damascus. The line about the doctor who was awake all night has no source. It is only very likely.','David W. Tschanz, '+a('https://www.aramcoworld.com/articles/2017/the-islamic-roots-of-the-modern-hospital','The Islamic Roots of the Modern Hospital')+' (2017). On the eye hospital in 2025: '+a('https://www.masrawy.com/news/news_egypt/details/2025/10/2/2865228/','in Arabic')+'. '+a('https://collections.qm.org.qa/en/objects/apothecary-jar-po401999','The jar')+'. '+a('https://www.hurriyetdailynews.com/health-museum-in-edirne-hosts-nearly-160-000-visitors-in-2025-217508','Visitors in Edirne')+'. The two copies of al-Balkhi: <i>Temaşa</i> 13 (2020), '+a('https://dergipark.org.tr/tr/download/article-file/1223286','pp. 144–145, in German')+'.'),
  src('The shadows','You only ever see the people as shadows. That is partly a nod to Ibn Daniyal, who treated eyes in Cairo, died in 1310, and wrote the oldest shadow plays that survive in Arabic. There is a cat in every scene.','Ahmed Shafik, <i>Al-Andalus Magreb</i> 21 (2014), p. 118.'),
  src('The stars','The bright ones, 230 of them, are in their true places for a February night in Aleppo. The faint ones between them are scattered by chance, and so are the falling stars. The Moon has tonight’s real phase but stays where it is, because its light on the walls was worked out beforehand. The Arabic names mostly follow Kunitzsch and Smart, and the doubtful ones are left out.'),
  src('What I left out','The story of two people paid to walk past the sick and whisper how well they looked. It is lovely and widely told, but the oldest version I could find is a radio talk from 1955, and the speaker only says he had heard it.'),
  '<h3>How it is made</h3><p>Nothing here is a photo or a recording. The building, the tiles, the light, the people and the music are all worked out from numbers, inside this one file. It needs no internet connection and sends nothing anywhere.</p>'];
