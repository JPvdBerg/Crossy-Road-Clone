import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-webgl';
import * as poseDetection from '@tensorflow-models/pose-detection';
import { queueMove } from '../components/Player';

let detector, video, canvas, ctx;

// Adaptive Baselines for stable tracking
let baselineY = null;
let rightWristBaselineX = null;
let leftWristBaselineX = null;

// Track the current physical state to prevent accidental double-moves
let poseState = {
  leftSwipe: false, 
  rightSwipe: false, 
  jumping: false
};

export async function initializePoseDetection() {
  try {
    video = document.createElement('video');
    const stream = await navigator.mediaDevices.getUserMedia({ 
      video: { facingMode: 'user' } 
    }).catch(err => {
      console.error("Camera access denied:", err);
      alert("Please ensure camera permissions are granted.");
      throw err;
    });

    video.srcObject = stream;
    
    await new Promise((resolve) => {
      video.onloadedmetadata = () => {
        video.width = video.videoWidth;
        video.height = video.videoHeight;
        video.play();
        resolve();
      };
    });

    setupCanvas();

    await tf.ready();
    const detectorConfig = { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING };
    detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, detectorConfig);

    detectPose();
  } catch (error) {
    console.error("Initialization failed:", error);
  }
}

function setupCanvas() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  const scale = 320 / video.videoWidth;
  canvas.width = 320; 
  canvas.height = video.videoHeight * scale;
  
  canvas.style = "position:absolute; bottom:20px; right:20px; border:3px solid white; border-radius:8px; transform:scaleX(-1); z-index:1000; background-color:black;";
  
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
}

async function detectPose() {
  if (!detector || !video) return;

  try {
    const poses = await detector.estimatePoses(video);
    if (ctx) ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    if (poses.length > 0) {
      const keypoints = poses[0].keypoints;
      drawKeypoints(keypoints);
      analyzeMovement(keypoints);
    }
  } catch (error) {
    console.error("Detection loop error:", error);
  }

  requestAnimationFrame(detectPose);
}

function drawKeypoints(keypoints) {
  if (!ctx) return;
  const threshold = 0.5; 
  const scaleX = canvas.width / video.width;
  const scaleY = canvas.height / video.height;

  keypoints.forEach(kp => {
    if (kp.score > threshold) {
      ctx.beginPath();
      ctx.arc(kp.x * scaleX, kp.y * scaleY, 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#39ff14'; 
      ctx.fill();
    }
  });
}

function analyzeMovement(keypoints) {
  const minConfidence = 0.5; 
  const leftWrist = keypoints.find(kp => kp.name === 'left_wrist' && kp.score > minConfidence);
  const rightWrist = keypoints.find(kp => kp.name === 'right_wrist' && kp.score > minConfidence);
  const leftShoulder = keypoints.find(kp => kp.name === 'left_shoulder' && kp.score > minConfidence);
  const rightShoulder = keypoints.find(kp => kp.name === 'right_shoulder' && kp.score > minConfidence);
  
  const swipeThreshold = 40; 

  // 1. RIGHT STEERING
  if (rightWrist) {
    if (!rightWristBaselineX) rightWristBaselineX = rightWrist.x;
    const isRightSwiping = rightWrist.x < rightWristBaselineX - swipeThreshold; 
    if (isRightSwiping && !poseState.rightSwipe) {
      queueMove('right');
      poseState.rightSwipe = true; 
    } else if (!isRightSwiping) {
      poseState.rightSwipe = false; 
      rightWristBaselineX = rightWristBaselineX * 0.95 + rightWrist.x * 0.05;
    }
  }

  // 2. LEFT STEERING
  if (leftWrist) {
    if (!leftWristBaselineX) leftWristBaselineX = leftWrist.x;
    const isLeftSwiping = leftWrist.x > leftWristBaselineX + swipeThreshold;
    if (isLeftSwiping && !poseState.leftSwipe) {
      queueMove('left');
      poseState.leftSwipe = true; 
    } else if (!isLeftSwiping) {
      poseState.leftSwipe = false; 
      leftWristBaselineX = leftWristBaselineX * 0.95 + leftWrist.x * 0.05;
    }
  }

  // 3. JUMPING (Forward)
  if (leftShoulder && rightShoulder) {
    const currentShoulderY = (leftShoulder.y + rightShoulder.y) / 2;
    if (baselineY === null) baselineY = currentShoulderY;

    const jumpThreshold = 15; 
    const isJumping = currentShoulderY < baselineY - jumpThreshold;

    if (isJumping && !poseState.jumping) {
      queueMove('forward');
      poseState.jumping = true; 
    } else if (!isJumping) {
      poseState.jumping = false; 
      // ONLY update the baseline when not actively moving to keep it stable
      if (!poseState.leftSwipe && !poseState.rightSwipe) {
        baselineY = baselineY * 0.99 + currentShoulderY * 0.01; 
      }
    }
  }
}