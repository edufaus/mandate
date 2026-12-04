// Public-site room: replaces the Claude artifact room with a free public MQTT relay.
// Hash format: #CODE (player), #host-CODE (host). An optional ~N suffix picks a backup broker.
(function(){
  const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081'];
  const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const parse=()=>{const h=decodeURIComponent(location.hash.slice(1)).trim().toUpperCase();const m=h.match(/^(HOST-)?([A-Z0-9]{4,6})(?:~([0-9]))?$/);
    return m?{host:!!m[1],code:m[2],b:+(m[3]||0)}:{host:false,code:'',b:0}};
  const st=parse();
  const base=()=>location.origin+location.pathname;
  const MQ=window.MQ={code:st.code,host:st.host,broker:st.b,
    joinUrl:()=>st.code?base()+'#'+st.code+(st.b?'~'+st.b:''):base(),
    shortUrl:()=>(base()+'#'+st.code+(st.b?'~'+st.b:'')).replace(/^https?:\/\//,''),
    newHost:b=>{let c='';for(let i=0;i<4;i++)c+=ABC[Math.floor(Math.random()*ABC.length)];location.hash='host-'+c+(b?'~'+b:'');location.reload()},
    goCode:c=>{c=String(c||'').trim().toUpperCase().replace(/[^A-Z0-9~]/g,'');if(!c)return false;location.hash=c;location.reload();return true},
    leaveHost:()=>{history.replaceState(null,'','#'+st.code+(st.b?'~'+st.b:''));MQ.host=false}};

  function connectRoom(){
    return new Promise(resolve=>{
      if(!st.code||!window.mqtt){resolve(null);return}
      const me=Math.random().toString(36).slice(2,10),T='mots7/'+st.code+'/';
      const peers={},subs={},peerCbs=[];let mine=null,done=false;
      const client=mqtt.connect(BROKERS[st.b]||BROKERS[0],{clientId:'mots_'+me,clean:true,keepalive:20,reconnectPeriod:2000,connectTimeout:8000,
        will:{topic:T+'p/'+me,payload:'',retain:true,qos:0}});
      const fire=ch=>peerCbs.forEach(f=>{try{f(ch)}catch(e){}});
      const pubPres=()=>{if(mine&&client.connected)client.publish(T+'p/'+me,JSON.stringify({t:Date.now(),p:mine}),{retain:true,qos:0})};
      client.on('connect',()=>{
        client.subscribe([T+'p/+',T+'e/+'],{qos:0},()=>{pubPres();if(!done){done=true;resolve(room)}});
      });
      client.on('message',(topic,buf)=>{
        const rest=topic.slice(T.length),s=buf.toString();
        if(rest.startsWith('p/')){const id=rest.slice(2);if(id===me)return;
          if(!s){if(peers[id]){delete peers[id];fire({joined:[],left:[id]})}return}
          let m;try{m=JSON.parse(s)}catch(e){return}
          if(!m||typeof m!=='object'||Date.now()-(+m.t||0)>90000)return;
          const isNew=!peers[id];peers[id]={p:m.p,seen:Date.now()};fire({joined:isNew?[id]:[],left:[],updated:isNew?[]:[id]})}
        else if(rest.startsWith('e/')){const name=rest.slice(2);let d;try{d=JSON.parse(s)}catch(e){return}
          (subs[name]||[]).forEach(f=>{try{f({data:d})}catch(e){}})}
      });
      setInterval(pubPres,10000);
      setInterval(()=>{const now=Date.now(),gone=Object.keys(peers).filter(id=>now-peers[id].seen>32000);gone.forEach(id=>delete peers[id]);if(gone.length)fire({joined:[],left:gone})},5000);
      window.addEventListener('pagehide',()=>{try{client.publish(T+'p/'+me,'',{retain:true});client.end(true)}catch(e){}});
      setTimeout(()=>{if(!done){done=true;resolve(null)}},9000);
      const room={
        presence:p=>{mine=p;pubPres();return Promise.resolve()},
        peers:()=>Object.entries(peers).map(([id,v])=>({id,presence:v.p})),
        on:(name,f)=>{(subs[name]=subs[name]||[]).push(f);return()=>{}},
        onPeers:f=>{peerCbs.push(f);return()=>{}},
        emit:(name,data)=>{if(client.connected)client.publish(T+'e/'+name,JSON.stringify(data),{retain:name==='state',qos:0});return Promise.resolve()},
        connected:()=>client.connected};
    });
  }
  window.claude={use:n=>n==='room'?connectRoom():n==='user'?Promise.resolve({canEdit:async()=>true}):Promise.resolve(null)};
})();
