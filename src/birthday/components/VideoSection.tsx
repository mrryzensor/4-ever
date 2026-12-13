import React from 'react';
import { BIRTHDAY_CARD_THEMES } from '../themes.ts';
import { AnimatedFilmReel, StyleSpecificDivider } from './AnimatedSvgs.tsx';
import { VideoSectionBase, VideoSectionProps } from '../../components/VideoSectionBase.tsx';

export const VideoSection: React.FC<VideoSectionProps> = (props) => (
  <VideoSectionBase
    {...props}
    config={{
      themes: BIRTHDAY_CARD_THEMES,
      fallbackStyle: 'classic-gold',
      heading: 'Nuestra Historia en Video',
      subtitle:
        'Revive el Save The Date, la propuesta de matrimonio y los mensajes más emotivos de nuestros seres queridos.',
      formTitle: 'Agregar Video de Boda',
      defaultAuthor: 'Novios',
      authorPlaceholder: 'Ej. Lucas Martín',
      renderFilmReel: (color) => <AnimatedFilmReel className="w-10 h-10" color={color} />,
      renderDivider: ({ cardStyle, dividerStyle, color }) => (
        <StyleSpecificDivider
          cardStyle={cardStyle}
          dividerStyle={dividerStyle}
          className="w-48 sm:w-60 h-8 mx-auto mt-2"
          color={color}
        />
      ),
    }}
  />
);
