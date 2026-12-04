import {FilesetResolver,HandLandmarker,PoseLandmarker} from '@mediapipe/tasks-vision';
let hands,pose,frameNumber=0,lastPose=null,lastPoseTime=-Infinity;
self.onmessage=async({data})=>{
 if(data.type==='init'){
  try{const files=await FilesetResolver.forVisionTasks('/wasm');
   hands=await HandLandmarker.createFromOptions(files,{canvas:new OffscreenCanvas(480,360),baseOptions:{modelAssetPath:'/models/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.45});
   pose=await PoseLandmarker.createFromOptions(files,{canvas:new OffscreenCanvas(480,360),baseOptions:{modelAssetPath:'/models/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.45,outputSegmentationMasks:false});
   self.postMessage({type:'ready'});
  }catch(e){self.postMessage({type:'error',message:e.message});}
 }else if(data.type==='frame'){
  try{const start=performance.now(),h=hands.detectForVideo(data.frame,data.time),handMs=performance.now()-start,poseFresh=frameNumber++%3===0;
   if(poseFresh){lastPose=pose.detectForVideo(data.frame,data.time);lastPoseTime=data.time;}
   self.postMessage({type:'result',time:data.time,hands:h.landmarks,handScores:h.handedness.map(h=>h[0]?.score||.5),handLabels:h.handedness.map(h=>h[0]?.categoryName||null),pose:lastPose?.landmarks[0],world:lastPose?.worldLandmarks[0],poseTime:lastPoseTime,poseFresh,handMs,ms:performance.now()-start});}
  catch(e){self.postMessage({type:'error',message:e.message});}
  finally{data.frame.close();}
 }
};
