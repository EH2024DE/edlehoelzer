import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const radius = .3;
const edgeSlots = [0, 1, 4, 5];

export function edgeUV(face, x, z, w, d) {
  return face === 0 ? .5-z/d : face === 1 ? .5+z/d : face === 4 ? .5+x/w : .5-x/w;
}

function paintEdges(canvases,image) {
  const w=image.width,d=image.height;
  for(const [i,canvas] of canvases.entries()){
    const ctx=canvas.getContext('2d');
    ctx.save();
    if(i===1||i===3){ctx.translate(canvas.width,0);ctx.scale(-1,1);}
    if(i<2){
      ctx.translate(canvas.width,0);ctx.rotate(Math.PI/2);
      ctx.drawImage(image,i===0?w-4:3,0,1,d,0,0,canvas.height,canvas.width);
    }else ctx.drawImage(image,0,i===2?d-4:3,w,1,0,0,canvas.width,canvas.height);
    ctx.restore();
  }
}

export function photoBoard(model,map,backMap) {
  const {w,d,h}=model, geometry=new RoundedBoxGeometry(w,h,d,4,radius);
  const p=geometry.attributes.position,uv=geometry.attributes.uv;
  const groups=geometry.groups.slice(), indices=[];
  geometry.clearGroups();
  for(const {start,count,materialIndex:face} of groups){
    const offset=indices.length;
    for(let i=start;i<start+count;i+=3){
      for(let j=i;j<i+3;j++){
        const x=p.getX(j),z=p.getZ(j);
        if(edgeSlots.includes(face))uv.setXY(j,edgeUV(face,x,z,w,d),.5+p.getY(j)/h);
        else uv.setXY(j,.5+x/w,.5-z/d);
        indices.push(j);
      }
    }
    geometry.addGroup(offset,indices.length-offset,face);
  }
  geometry.setIndex(indices);
  if(model.rubberFeet){
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i),z=Math.abs(p.getZ(i));
      if(x>19&&y<-.2&&z<9)p.setY(i,y+1.25*(1-(z/9)**6)*Math.min(1,(x-19)/2.5)*Math.min(1,(-y-.2)/1.8));
    }
    geometry.computeVertexNormals();
  }
  const canvases=edgeSlots.map(face=>{
    const canvas=document.createElement('canvas');
    canvas.width=face<2?map.image.height:map.image.width;canvas.height=48;
    return canvas;
  });
  paintEdges(canvases,map.image);
  const materials=edgeSlots.map((face,i)=>{
    const texture=new THREE.CanvasTexture(canvases[i]);
    texture.colorSpace=map.colorSpace;texture.anisotropy=map.anisotropy;
    return new THREE.MeshStandardMaterial({map:texture,color:'#c9c2b6',roughness:1});
  });
  const top=new THREE.MeshBasicMaterial({map});
  const body=new THREE.Mesh(geometry,[materials[0],materials[1],top,new THREE.MeshBasicMaterial({map:backMap}),materials[2],materials[3]]);
  body.position.y=h/2;
  body.userData.edgeTextures=materials.map(material=>material.map);
  body.userData.refreshEdges=()=>{
    paintEdges(canvases,map.image);
    body.userData.edgeTextures.forEach(texture=>texture.needsUpdate=true);
  };
  return body;
}
