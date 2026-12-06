// Every name and message below is fictional. Seeded generation runs only in demo mode.
export function demoFile(year:number) {
  let seed=709;
  const next=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const profiles=['Мира','Лев','Вера','Юна','Саша','Кир'];
  const snippets=[
    'Пойдем за кофе ☕ хорошая идея','Смотри как красиво 🌙✨','Отличный план! 🙌🏽',
    'Скину плейлист вечером 🎧','Как твои дела? 💙','Привет! Встретимся завтра ☕',
    'В дороге. До встречи ✈️','В следующий раз возьмем кофе и пойдём гулять 🚶🏽‍♀️',
    'Мой любимый маршрут через парк. Там даже в декабре тихо, особенно после снегопада ❄️',
    'Hello, see you soon! ✨','Хорошее кино, вечер получился отличным 🍿','Это было чертовски красиво 💙',
  ];
  const chats=profiles.map((name,i)=>({name,id:200+i,type:i===5?'private_supergroup':'personal_chat',
    messages:[] as Record<string,unknown>[]}));
  chats[5].name='Орбита · друзья';
  const end=Date.UTC(year+1,0,1);
  const ceiling=Math.min(end,Date.now());
  let dayIndex=0;
  for(let day=Date.UTC(year,0,1);day<ceiling;day+=864e5,dayIndex++) {
    for(const [i,chat] of chats.entries()) {
      if (next(101)> (i===0?68:22)) continue;
      const count=3+next(16)+(dayIndex%13===0?17:0);
      const hour=next(24);
      const start=day+hour*3600e3+next(18)*60000;
      let id=chat.messages.length;
      for(let j=0;j<count;j++) {
        const mine=Math.floor(j/2)%2===0;
        const stamp=start+j*(30+next(113))*1000;
        if (stamp>=ceiling) break;
        const media=next(31);
        const row:Record<string,unknown>={id:++id,type:'message',date_unixtime:String(stamp/1000),
          from_id:'user'+(mine?100:chat.id),from:mine?'Ника':profiles[i],text:snippets[next(snippets.length)]};
        if(j>0 && j%2===0 && next(3)===0) row.reply_to_message_id=id-1;
        if(media<3){row.media_type='voice_message';row.duration_seconds=12+next(138);row.text='';}
        else if(media===3){row.media_type='video_message';row.duration_seconds=6+next(42);row.text='';}
        else if(media===4) row.photo='photos/fictional.jpg';
        else if(media===5) row.media_type='sticker';
        if(i===0 && dayIndex%29===0 && j===1) {
          Object.assign(row,{type:'service',actor_id:'user100',action:'phone_call',duration_seconds:420+next(1800),discard_reason:'hangup'});
        }
        chat.messages.push(row);
      }
    }
  }
  return new File([JSON.stringify({personal_information:{user_id:100,first_name:'Ника'},chats:{list:chats}})],
    'demo-synthetic.json',{type:'application/json'});
}
