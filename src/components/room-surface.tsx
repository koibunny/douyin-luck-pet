import { View } from '@tarojs/components';
import type { PropsWithChildren } from 'react';
import './pet-room.css';

/** Shared single-screen play surface: header, flexible pet stage and action deck. */
export function RoomSurface({ children }: PropsWithChildren) {
  return <View className="room-shell" data-layout="page">{children}</View>;
}
