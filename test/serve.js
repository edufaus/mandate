const http=require('http'),fs=require('fs'),path=require('path');const R=require('path').join(__dirname,'..');
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.endsWith('/'))u+='index.html';fs.readFile(path.join(R,u),(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(d)})}).listen(8772,()=>console.log('up'));
