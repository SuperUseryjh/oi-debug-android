import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

// The same illustration is used at two sizes: sign-in and the empty conversation.
export const Companion = React.memo(function Companion({ width }: { width: number }) {
  return <Svg width={width} height={width * 2 / 3} viewBox="0 0 480 320" accessible={false}>
    <Defs>
      <LinearGradient id="shell" x1="30%" y1="0%" x2="65%" y2="100%">
        <Stop stopColor="#fff" /><Stop offset=".45" stopColor="#F8FBFF" />
        <Stop offset=".8" stopColor="#D8E5FF" /><Stop offset="1" stopColor="#93ACF7" />
      </LinearGradient>
      <LinearGradient id="blue" x1="15%" y1="0%" x2="75%" y2="100%">
        <Stop stopColor="#8AAEFF" /><Stop offset=".42" stopColor="#4772FF" /><Stop offset="1" stopColor="#233FC3" />
      </LinearGradient>
      <LinearGradient id="glass" x1="25%" y1="0%" x2="50%" y2="100%">
        <Stop stopColor="#435582" /><Stop offset=".45" stopColor="#172751" /><Stop offset="1" stopColor="#0C173C" />
      </LinearGradient>
      <LinearGradient id="led" x2="0%" y2="100%">
        <Stop stopColor="#E1FEFF" /><Stop offset="1" stopColor="#50DAFF" />
      </LinearGradient>
      <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
        <Stop stopColor="#789BFF" stopOpacity=".6" /><Stop offset="1" stopColor="#86ABFF" stopOpacity="0" />
      </RadialGradient>
    </Defs>
    <Ellipse cx="240" cy="180" rx="235" ry="140" fill="url(#glow)" opacity=".65" />
    <Ellipse cx="240" cy="289" rx="172" ry="24" fill="url(#glow)" />
    <Ellipse cx="240" cy="289" rx="112" ry="6" fill="#3951BC" opacity=".12" />
    <G transform="rotate(-13 240 170)" fill="none" stroke="#93AEFF">
      <Ellipse cx="240" cy="170" rx="218" ry="77" strokeDasharray="5 7" />
      <Circle cx="28" cy="188" r="6" fill="#ACC4FF" stroke="white" strokeWidth="2" />
      <Circle cx="424" cy="129" r="5" fill="#749BFF" stroke="white" strokeWidth="2" />
    </G>
    <Path fill="#6587FF" d="M136 38q2 12 13 13-11 2-13 13-2-11-13-13 11-1 13-13M427 182q2 11 12 12-10 2-12 12-2-10-12-12 10-1 12-12" />
    <Path fill="#FFBB46" d="M353 22q2 17 17 19-15 2-17 19-2-17-17-19 15-2 17-19M93 190q1 11 11 12-10 1-11 12-1-11-11-12 10-1 11-12" />
    <Circle cx="392" cy="253" r="5" fill="#839EFF" />
    <Circle cx="66" cy="75" r="4" fill="#79DECA" />
    {/* Floating editor and accepted result */}
    <G transform="rotate(-11 80 128)">
      <Rect x="33" y="98" width="94" height="68" rx="13" fill="#738ED4" />
      <Rect x="33" y="94" width="94" height="68" rx="13" fill="url(#glass)" stroke="#EFF5FF" strokeWidth="2" />
      <Circle cx="46" cy="106" r="2.6" fill="#FF899C" /><Circle cx="55" cy="106" r="2.6" fill="#FFD466" />
      <Circle cx="64" cy="106" r="2.6" fill="#79F1D5" />
      <G strokeWidth="4" strokeLinecap="round">
        <Path d="M47 120h17m8 0h22m-37 18h18" stroke="#84A9FF" />
        <Path d="M57 129h11m8 0h31m-60 18h21" stroke="#67F2D7" />
        <Path d="M83 138h16" stroke="#FECB81" />
      </G>
    </G>
    <G transform="rotate(13 397 123)">
      <Rect x="364" y="95" width="66" height="66" rx="20" fill="#AABFFA" />
      <Rect x="364" y="90" width="66" height="66" rx="20" fill="url(#shell)" stroke="white" strokeWidth="2" />
      <Circle cx="397" cy="123" r="21" fill="#20C69F" />
      <Path d="M387 123l7 7 13-14" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </G>
    {/* Body, antenna, headphones and visor */}
    <Rect x="178" y="172" width="124" height="108" rx="50" fill="url(#shell)" />
    <G transform="rotate(-6 240 126)">
      <Path d="M240 69V35" stroke="#4B65BA" strokeWidth="7" />
      <Circle cx="240" cy="29" r="14" fill="url(#blue)" stroke="white" strokeWidth="2" />
      <Ellipse cx="236" cy="24" rx="4" ry="3" fill="#C0DBFF" />
      <Rect x="124" y="100" width="232" height="65" rx="27" fill="url(#blue)" />
      <Rect x="133" y="93" width="214" height="79" rx="24" fill="url(#blue)" />
      <Rect x="144" y="52" width="192" height="148" rx="65" fill="url(#shell)" stroke="#fff" strokeWidth="2" />
      <Rect x="158" y="78" width="164" height="105" rx="48" fill="#9DB4ED" />
      <Rect x="159" y="82" width="162" height="100" rx="47" fill="url(#glass)" />
      <Path d="M174 111q12-22 42-22h39" stroke="#C3DEFF" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" fill="none" />
      <G fill="url(#led)">
        <Rect x="201" y="112" width="15" height="30" rx="7.5" />
        <Rect x="264" y="112" width="15" height="30" rx="7.5" />
      </G>
      <Path d="M230 145q10 12 20 0" stroke="#77EFFF" strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <Path d="M191 147h8m82 0h8" stroke="#779EFF" strokeWidth="5" strokeLinecap="round" />
    </G>
    <Ellipse cx="168" cy="234" rx="24" ry="37" transform="rotate(28 168 234)" fill="url(#shell)" />
    <Ellipse cx="312" cy="234" rx="24" ry="37" transform="rotate(-28 312 234)" fill="url(#shell)" />
    {/* Laptop */}
    <Path d="M137 214q-3-16 13-16h180q16 0 13 16l-13 65H150Z" fill="url(#blue)" stroke="#BFD2FF" strokeWidth="2.5" />
    <Path d="M227 228l-12 11 12 11M253 228l12 11-12 11M244 224l-8 30" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    <Rect x="130" y="274" width="220" height="13" rx="6.5" fill="#253EAD" />
    <Rect x="130" y="273" width="220" height="9" rx="4.5" fill="#799AFF" />
    <Path d="M218 273h44q0 5-6 5h-32q-6 0-6-5" fill="#3955CD" />
  </Svg>;
});
