import React from 'react';
import { Composition } from 'remotion';
import { Main } from './Main';
import { FPS, W, H, DURATION } from './theme';
export const RemotionRoot: React.FC = () => (
  <Composition id="ChristmasUnlocked" component={Main} durationInFrames={Math.round(DURATION * FPS)} fps={FPS} width={W} height={H} />
);
