// Draws each picture as brightness values for the 150 by 51 sensors on the wall.
function wallSigns(signs){
  const S=8, out=new Uint8Array(150*51*2);
  const art={
    chair(c){
      c.lineWidth=1.7;
      const L=(...p)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke()};
      L(3,24.4,3,1.2);L(12.4,21,12.4,.9);
      L(3,2,12.4,1.7);L(3,5.6,12.4,5.2);
      c.lineWidth=1.05;L(6.1,5,6.1,13.4);L(9.3,5,9.3,13);
      c.beginPath();c.moveTo(2.2,14.2);c.lineTo(12.6,12.8);c.lineTo(17.4,15.6);c.lineTo(6.8,17.6);c.closePath();c.fill();
      c.lineWidth=1.7;L(7.4,16.5,7.4,24.6);L(16.5,15.6,16.5,23);
    },
    muon(c){
      c.lineWidth=2.5;c.beginPath();c.ellipse(9.5,13.5,7.6,8.6,0,0,7);c.stroke();
      c.globalAlpha=.36;c.beginPath();c.ellipse(9.5,13.5,5,6,0,0,7);c.fill();c.globalAlpha=1;
      c.beginPath();c.arc(9.5,13.5,1.5,0,7);c.fill();
      c.lineWidth=1.1;c.beginPath();c.moveTo(17.6,.6);c.lineTo(9.5,13.5);c.stroke();
    },
    knight(c){
      c.beginPath();c.moveTo(4.2,20);c.bezierCurveTo(4.4,15.6,8.8,14.4,9.2,11.2);c.lineTo(5.6,12.6);c.lineTo(3.7,14);c.lineTo(1.7,11.8);
      c.lineTo(5,6);c.lineTo(5.6,3.6);c.lineTo(7,.6);c.lineTo(9.2,3);c.bezierCurveTo(15.6,3.4,18,9.6,16,20);c.closePath();c.fill();
      c.beginPath();c.roundRect(2.4,21,15.4,3.6,1);c.fill();
      c.globalCompositeOperation='destination-out';c.beginPath();c.arc(7.5,7.4,.95,0,7);c.fill();
    },
    barbell(c){
      c.translate(9.5,12.5);
      c.fillRect(-9.5,-1,19,2);
      for(const s of [-1,1]){c.beginPath();c.roundRect(s*5-1,-6.5,2,13,.6);c.fill();c.beginPath();c.roundRect(s*7.5-.5,-4.5,1,9,.3);c.fill()}
    },
    book(c){
      for(const s of [-1,1]){
        c.save();c.translate(9.5,0);c.scale(s,1);
        c.beginPath();c.moveTo(.7,7.4);c.bezierCurveTo(3,4.9,7,4.9,9.4,6.2);c.lineTo(9.4,19.2);c.bezierCurveTo(7,17.9,3,17.9,.7,20.4);c.closePath();c.fill();
        c.globalCompositeOperation='destination-out';c.lineWidth=.95;
        for(const y of [9.6,12.5,15.4]){c.beginPath();c.moveTo(2.4,y);c.quadraticCurveTo(5,y-1.4,7.8,y-.9);c.stroke()}
        c.restore();
      }
    },
    links(c){
      // The cat from the GitHub logo, drawn large enough for its ears and tail to survive.
      c.beginPath();c.moveTo(1.6,4.2);c.lineTo(2.2,4.2);c.lineTo(5,6);c.quadraticCurveTo(7,5.4,9,6);c.lineTo(11.8,4.2);c.lineTo(12.4,4.2);
      c.quadraticCurveTo(13,6,12.4,7.6);c.bezierCurveTo(14.6,11,13,15.2,9,15.6);c.lineTo(10,17.4);c.lineTo(10,20.4);c.lineTo(4.4,20.4);c.lineTo(4.4,17.4);c.lineTo(5,15.6);
      c.bezierCurveTo(1,15.2,-.6,11,1.6,7.6);c.quadraticCurveTo(1,6,1.6,4.2);c.fill();
      c.lineWidth=1.3;c.beginPath();c.moveTo(4.6,18.7);c.quadraticCurveTo(2.4,19.2,1,16.6);c.stroke();
      c.translate(16,6);c.beginPath();c.roundRect(0,0,13,13,1.6);c.fill();
      c.globalCompositeOperation='destination-out';
      c.fillRect(2.1,5.1,1.9,6);c.beginPath();c.arc(3.05,3,1.15,0,7);c.fill();
      c.fillRect(5.3,5.1,1.8,6);c.lineWidth=1.8;c.beginPath();c.moveTo(6.2,11.1);c.lineTo(6.2,8);c.bezierCurveTo(6.2,5.2,10,5.2,10,8);c.lineTo(10,11.1);c.stroke();
    }
  };
  signs.forEach((s,k)=>{
    const w=s.art==='links'?29:19,h=25,cv=document.createElement('canvas');
    cv.width=w*S;cv.height=h*S;
    const c=cv.getContext('2d',{willReadFrequently:true});
    c.scale(S,S);c.fillStyle=c.strokeStyle='#fff';c.lineCap=c.lineJoin='round';
    art[s.art](c);
    const px=c.getImageData(0,0,w*S,h*S).data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let sum=0;
      for(let j=0;j<S;j++)for(let i=0;i<S;i++)sum+=px[((y*S+j)*w*S+x*S+i)*4+3];
      const col=((s.col+x-(w>>1))%150+150)%150,row=25+s.row+(h>>1)-y,at=(row*150+col)*2;
      const v=sum/(S*S);
      if(v>out[at]){out[at]=Math.min(255,v*1.15);out[at+1]=k*40}
    }
  });
  return out;
}
