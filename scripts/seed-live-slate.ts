// npx tsx scripts/seed-live-slate.ts > slate.sql
// Review and apply to momentum-db after 0004. No network access here.
import { todayIst } from "../shared/time-ist";
import type { Coverage,Fixture } from "../shared/coverage";
const bcci="https://www.bcci.tv/news/article/fixtures-unveiled-for-team-india-s-international-home-season-2026-27";
const fide="https://worldrapidandblitz.fide.com/schedule";
const fmt=(month:string,d:number)=>month+"-"+String(d).padStart(2,"0");
const dec=(d:number)=>fmt("2026-12",d),jan=(d:number)=>fmt("2027-01",d),feb=(d:number)=>fmt("2027-02",d);
const match=(date:string,time:string,label:string,venue:string,result?:string,end?:string):Fixture=>({date,time,label,venue,result,end});
const sql=(v:unknown)=>v==null?"NULL":"'"+String(v).replaceAll("'","''")+"'";
const stamp=new Date().toISOString();
const series=(team:string,format:string)=>({question:"Who will win the "+format+" series?",options:["India",team,"Draw"]});
function seed(id:string,name:string,gender:string,city:string,state:string,country:string,venue:string,format:string,org:string,
  urls:string[],data:Coverage & {schedule:Fixture[]},description:string,extra?:{prize_pool?:string;watch_url?:string}){
  const sport=org==="BCCI"||org==="ICC"||org==="Cricket South Africa"?"Cricket":"Chess";
  const start=data.schedule[0].date, last=data.schedule.at(-1)!,end=last.end||last.date;
  if(data.schedule.some((s,i)=>i && s.date<data.schedule[i-1].date || s.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time))) throw Error(id);
  const values={
    event_id:id,event_name:name,official_event_name:name,sport,sport_category:sport,discipline:format,
    competition_level:"International",event_type:"International tournament",gender_category:gender,
    age_category:"Senior",international_or_domestic:"International",start_date:start,end_date:end,
    date_precision:"EXACT",date_status:"CONFIRMED",country,state_or_union_territory:state,city,venue,
    organizer:org,competition_format:format,prize_pool:extra?.prize_pool??null,watch_url:extra?.watch_url??null,
    official_event_url:urls[0],source_urls:JSON.stringify(urls),
    event_description:description,verification_status:"CONFIRMED",last_verified_at:stamp,last_updated_at:stamp,
    event_status:todayIst()<start?"UPCOMING":todayIst()>end?"COMPLETED":"ONGOING",follow_or_participate:"follow",
    coverage_json:JSON.stringify({tier:4,...data})
  };
  const preserve=["event_id","sport_category","event_type","discipline","organizer","verification_status"];
  const updates=Object.keys(values).filter(k=>!preserve.includes(k)).map(k=>
    k==="official_event_name"
      ? "official_event_name=CASE WHEN events_2026.official_event_name IS NULL OR events_2026.official_event_name=events_2026.event_name THEN excluded.official_event_name ELSE events_2026.official_event_name END"
      : k+"=excluded."+k
  );
  const changed=[
    "COALESCE(events_2026.coverage_json,'')<>COALESCE(excluded.coverage_json,'')",
    "COALESCE(events_2026.event_name,'')<>COALESCE(excluded.event_name,'')",
    "COALESCE(events_2026.prize_pool,'')<>COALESCE(excluded.prize_pool,'')",
    "COALESCE(events_2026.watch_url,'')<>COALESCE(excluded.watch_url,'')",
  ];
  console.log("INSERT INTO events_2026 ("+Object.keys(values).join(",")+") VALUES ("+Object.values(values).map(sql).join(",")+
    ") ON CONFLICT(event_id) DO UPDATE SET "+updates.join(",")+" WHERE "+changed.join(" OR ")+";");
}
seed("v-307","India vs Sri Lanka Men's Series 2026","Men","Visakhapatnam","Andhra Pradesh","India","ACA-VDCA Stadium and five other venues","3 ODIs and 3 T20Is","BCCI",
 ["https://www.bcci.tv/series/international/65d2b784-4a75-41ca-8415-a345042030d6/sri-lanka-in-india-9061",bcci,
 "https://www.bcci.tv/news/article/indias-squads-for-muthoot-fincorp-white-ball-series-against-sl-announced",
 "https://www.bcci.tv/matches/237262/india-vs-sri-lanka/match-details","https://www.bcci.tv/matches/ee1fba4f-cc43-4e48-bdfb-82ebed42b075/More/match-details"],
 {aliases:["sri-lanka-tour-of-india-2026-men"],contenders:["Shubman Gill","Rohit Sharma","Virat Kohli","Shreyas Iyer","Axar Patel","Tilak Varma"],
 poll:series("Sri Lanka","T20I"),schedule:[
 match(dec(13),"14:00","1st ODI","Visakhapatnam","Sri Lanka won by 6 wickets"),
 match(dec(16),"14:00","2nd ODI","Bengaluru","India won by 96 runs"),
 match(dec(19),"14:00","3rd ODI","Narendra Modi Stadium, Ahmedabad"),
 match(dec(22),"19:00","1st T20I","Niranjan Shah Stadium, Rajkot"),
 match(dec(24),"19:00","2nd T20I","Barabati Stadium, Cuttack"),
 match(dec(27),"19:00","3rd T20I","MCA Stadium, Pune")]},
 "India host Sri Lanka across six cities. Shubman Gill captains the ODI side and Shreyas Iyer leads the T20I side.");
seed("v-ind-w-sa-2026","India Women vs South Africa Women 2026","Women","Gqeberha","Eastern Cape","South Africa","St George’s Park and five other venues","Test, 3 ODIs and 3 T20Is","Cricket South Africa",
 ["https://www.cricket.co.za/proteas-women-squads-for-indias-multi-format-visit-confirmed/",
 "https://www.bcci.tv/news/article/indias-womens-squad-for-all-format-tour-of-south-africa-announced",
 "https://www.bcci.tv/matches/b35adb8b-560a-49f9-9416-ede384a819f5/More/match-details",
 "https://www.bcci.tv/matches/9d88cd92-4d2b-4901-bad2-884652a5f226/south-africa-women-vs-india-women/match-details"],
 {contenders:["Smriti Mandhana","Shafali Verma","Harmanpreet Kaur","Jemimah Rodrigues","Deepti Sharma","Richa Ghosh"],
 poll:series("South Africa","T20I"),schedule:[
 match(dec(9),"13:30","Only Test","St George’s Park, Gqeberha","Draw",dec(12)),
 match(dec(16),"13:30","1st ODI","Boland Park, Paarl","India won by 80 runs"),
 match(dec(19),"17:30","2nd ODI","Newlands, Cape Town"),match(dec(22),"17:30","3rd ODI","Mangaung Oval, Bloemfontein"),
 match(dec(26),"21:30","1st T20I","Willowmoore Park, Benoni"),match(dec(29),"21:30","2nd T20I","NWC Oval, Potchefstroom"),
 match(dec(30),"21:30","3rd T20I","NWC Oval, Potchefstroom")]},
 "India’s tour of South Africa opens with a Test in Gqeberha and ends with two T20Is in Potchefstroom.");
seed("v-fide-wrb-2026","FIDE World Rapid & Blitz Championships 2026","Mixed","Istanbul","Istanbul","Türkiye","WOW Istanbul Hotel & Convention Center","Open and women’s rapid and blitz","FIDE",
 [fide,"https://www.fide.com/istanbul-prepares-for-a-spectacular-end-to-the-chess-year/"],
 {aliases:["fide-world-rapid-blitz-championships-2026"],contenders:["Arjun Erigaisi","Rameshbabu Praggnanandhaa","Rameshbabu Vaishali","Harika Dronavalli","Koneru Humpy"],
 watch:[
   {label:"FIDE Official YouTube (@FIDE_chess)",detail:"Official video streams & live commentary",url:"https://www.youtube.com/@FIDE_chess",kind:"youtube"},
   {label:"Lichess Live Boards",detail:"Real-time board tracking & moves",url:"https://lichess.org/broadcast",kind:"boards"}
 ],
 poll:{question:"Who will finish highest in the Open Rapid?",options:["Arjun Erigaisi","Rameshbabu Praggnanandhaa","Another Indian player"]},
 schedule:["Rapid · Open 1–5 / Women 1–4","Rapid · Open 6–9 / Women 5–8","Rapid · Open 10–13 / Women 9–11","Blitz · Open 1–13 / Women 1–10","Blitz · Final Swiss rounds and knockout"].map((label,i)=>({date:dec(26+i),time:"16:30",label}))},
 "The FIDE World Rapid & Blitz Championships open with three days of rapid chess. The first playing session each day starts at 4:30 PM IST.",
 {prize_pool:"€1,050,000",watch_url:"https://www.youtube.com/@FIDE_chess"});
seed("v-zim-odi-2027","India vs Zimbabwe Men's ODI Series 2027","Men","Kolkata","West Bengal","India","Kolkata, Hyderabad and Mumbai","3 ODIs","BCCI",[bcci],
 {team:"India men",poll:series("Zimbabwe","ODI"),schedule:["Kolkata","Hyderabad","Mumbai"].map((venue,i)=>match(jan(3+i*3),"14:00","ODI "+(i+1),venue))},
 "India host Zimbabwe for three one-day internationals in January.");
seed("v-020","Tata Steel Chess India 2027","Mixed","Kolkata","West Bengal","India","Dhono Dhanyo Auditorium, Alipore","Open and women’s rapid and blitz","Tata Steel Chess India",
 ["https://tatasteelchess.in/","https://ratings.fide.com/rated_tournaments.phtml?country=IND"],
 {aliases:["tata-steel-chess-india-rapid-and-blitz-2027"],schedule:[7,8,9,10].map(d=>({date:jan(d),label:d<9?"Rapid":"Blitz"}))},
 "Kolkata hosts two days each of rapid and blitz. Round times and the player list await confirmation.");
seed("v-wijk-2027","Tata Steel Chess Tournament 2027","Open","Wijk aan Zee","North Holland","Netherlands","Dorpshuis De Moriaan","Masters and Challengers · Classical","Tata Steel Chess",
 ["https://tatasteelchess.com/en/event-program/masters-challengers-1","https://tatasteelchess.com/en/news-media/chess-stars-wesley-so-arjun-erigaisi-and-parham-maghsoodloo-join-tata-steel-chess",
 "https://tatasteelchess.com/en/news-media/worlds-top-players-and-rising-stars-head-tata-steel-chess-tournament-2027"],
 {contenders:["Arjun Erigaisi","Nihal Sarin"],schedule:[{date:jan(15),label:"Tournament opens"},
 ...[16,17,18,19,20,22,23,24,26,27,29,30,31].map((d,i)=>({date:jan(d),time:d===31?"16:30":"18:30",label:"Round "+(i+1)}))]},
 "The first round is on 16 January. Play begins two hours earlier for the final round on 31 January.");
seed("v-bgt-2027","India vs Australia Men's Test Series 2027","Men","Nagpur","Maharashtra","India","Nagpur, Chennai, Guwahati, Ranchi and Ahmedabad","Border-Gavaskar Trophy · 5 Tests","BCCI",[bcci],
 {team:"India men",poll:series("Australia","Test"),schedule:["Nagpur","Chennai","Guwahati","Ranchi","Ahmedabad"].map((v,i)=>
 match([jan(21),jan(29),feb(11),feb(19),feb(27)][i],i===2?"09:00":"09:30","Test "+(i+1),v,undefined,[jan(25),feb(2),feb(15),feb(23),"2027-03-03"][i]))},
 "India and Australia contest five Tests. Guwahati starts half an hour earlier than the other four venues.");
const teams=["Australia","New Zealand","India","England","South Africa","Sri Lanka"];
seed("v-567","ICC Women's Champions Trophy 2027","Women","Mumbai","Maharashtra","India","Brabourne Stadium and Vadodara International Cricket Stadium","6 teams · T20Is","ICC",
 ["https://www.icc-cricket.com/media-releases/icc-women-s-champions-trophy-2027-schedule-announced"],
 {team:"India women",poll:{question:"Who will win the trophy?",options:teams},
 schedule:[[14,0,1,1],[14,2,3],[15,4,5,1],[16,2,1],[17,0,5,1],[18,3,4,1],[19,1,5],[20,2,4,1],[21,0,3],[22,1,4,1],[23,3,5,1],[23,2,0],[25,3,1,1],[25,2,5],[26,0,4],[28]].map(([d,a,b,v])=>
 match(feb(d),v&&[14,23,25].includes(d)?"16:30":"19:30",d===28?"Final":teams[a]+" vs "+teams[b],v?"Vadodara":"Mumbai"))},
 "India play five league matches from 14 to 25 February. Mumbai hosts the final on 28 February.");
for(const [id,result,source,end] of [
 ["v-in-guwahati-aiff-subjr-girls-2026","Manipur beat Maharashtra 6–1 in the Tier 1 final.","https://www.the-aiff.com/index.php/article/manipur-reclaim-sub-junior-girls-nfc-tier-1-title",dec(17)],
 ["v-in-anantapur-aiff-subjr-girls-2026","Tamil Nadu beat Goa 6–1 in the Tier 2 final.","https://www.the-aiff.com/article/tamil-nadu-clinch-sub-junior-girls-nfc-2026-27-tier-2-title",dec(15)]]) {
  console.log("UPDATE events_2026 SET coverage_json="+sql(JSON.stringify({result}))+",end_date="+sql(end)+",source_urls=json_insert(source_urls,'$[#]',"+sql(source)+"),last_updated_at="+sql(stamp)+" WHERE event_id="+sql(id)+" AND coverage_json IS NULL;");
}
console.log("UPDATE events_2026 SET coverage_json="+sql(JSON.stringify({tier:3,poll:{question:"Which state will finish first in the medal table?",options:["Maharashtra","Haryana","Karnataka","Another state or UT"]}}))+",last_updated_at="+sql(stamp)+" WHERE event_id='v-302' AND coverage_json IS NULL;");
