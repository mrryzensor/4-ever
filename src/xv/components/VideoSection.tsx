import React from 'react';
import { XV_CARD_THEMES } from '../themes.ts';
import { AnimatedFilmReel, StyleSpecificDivider } from './AnimatedSvgs.tsx';
import { VideoSectionBase, VideoSectionProps } from '../../components/VideoSectionBase.tsx';

export const VideoSection: React.FC<VideoSectionProps> = (props) => (
  <VideoSectionBase
    {...props}
    config={{
      themes: XV_CARD_THEMES,
      fallbackStyle: 'romantic-floral',
      heading: 'Mis Recuerdos en Video',
      subtitle:
        'Revive mi sesión previa de fotos, el video de mis mejores momentos y los mensajes más emotivos.',
      formTitle: 'Agregar Video de Mis XV',
      defaultAuthor: 'Quinceañera',
      authorPlaceholder: 'Ej. Valeria Mendoza',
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
