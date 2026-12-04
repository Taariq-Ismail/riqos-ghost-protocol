import {FilesetResolver,HandLandmarker,PoseLandmarker} from '@mediapipe/tasks-vision';
let hands,pose;
self.onmessage=async({data})=>{
 if(data.type==='init'){
  try{const files=await FilesetResolver.forVisionTasks('/wasm');
   hands=await HandLandmarker.createFromOptions(files,{canvas:new OffscreenCanvas(640,480),baseOptions:{modelAssetPath:'/models/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.7,minHandPresenceConfidence:.7,minTrackingConfidence:.7});
   pose=await PoseLandmarker.createFromOptions(files,{canvas:new OffscreenCanvas(640,480),baseOptions:{modelAssetPath:'/models/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.65,minPosePresenceConfidence:.65,minTrackingConfidence:.65,outputSegmentationMasks:false});
   self.postMessage({type:'ready'});
  }catch(e){self.postMessage({type:'error',message:e.message});}
 }else if(data.type==='frame'){
  try{const start=performance.now(),h=hands.detectForVideo(data.frame,data.time),p=pose.detectForVideo(data.frame,data.time);self.postMessage({type:'result',time:data.time,hands:h.landmarks,handScores:h.handedness.map(h=>h[0]?.score||0),pose:p.landmarks[0],world:p.worldLandmarks[0],ms:performance.now()-start});}
  catch(e){self.postMessage({type:'error',message:e.message});}
  finally{data.frame.close();}
 }
};
