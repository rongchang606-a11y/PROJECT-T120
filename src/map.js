export const point = (x, y) => ({ x, y })
const rect = (x, y, w, h, kind, label = '') => ({ x, y, w, h, kind, label })

export const depot = {
  id: 'depot',
  name: '物流枢纽',
  w: 72,
  h: 64,
  walls: [
    rect(0,0,72,1.3,'wall'), rect(0,62.7,72,1.3,'wall'), rect(0,1.3,1.3,61.4,'wall'), rect(70.7,1.3,1.3,61.4,'wall'),
    rect(4,5,17,8,'roof','仓储调度'), rect(49,4,17,10,'roof','转运中心'),
    rect(26,1.3,3,8,'wall'), rect(42,1.3,2,8.5,'wall'),
    rect(25,16,15,11,'roof','中央仓库'), rect(37,27,3,4,'wall'),
    rect(45,18,3,10,'container'), rect(60,27,7,2.8,'container'),
    rect(49,29.5,6,3,'container'), rect(54,17,7,2.2,'container'),
    rect(6,23,3,9,'container'), rect(11.8,15.5,3.6,2.2,'crate'),
    rect(18,20,2.4,2.6,'crate'), rect(23,31,6.5,4,'roof','设备间'),
    rect(13,37,14,9,'roof','维护工棚'), rect(34,37,2.6,8,'container'),
    rect(40.8,36,14,9,'roof','联运办公室'), rect(61,34,5,9,'roof','装卸通道'),
    rect(5,46,3.3,8,'container'), rect(29,50,14,3.8,'roof','货检站'),
    rect(48,51,7,3,'container'), rect(61,52,6,7,'roof','保养间'),
    rect(10,54,9,4,'container'), rect(30,58,4,2,'crate'),
    rect(57,21,2.4,2.2,'crate'), rect(52,24,1.9,2,'crate')
  ],
  sites: {
    A: { ...rect(10,15,13,13,'site'), pin: point(16,23), gates: [point(12,28.6), point(22.7,15)] },
    B: { ...rect(48,17,13,12.2,'site'), pin: point(55.5,24), gates: [point(49,27.5), point(56.5,15.9), point(61.5,23.8)] }
  },
  spawn: {
    CT: [point(36,8),point(34,9),point(38,9),point(32,7.5),point(40,7.5)],
    T: [point(36.5,57),point(38.5,56.3),point(40.5,57.5),point(34,55.3),point(43,56)]
  },
  defense: [
    { at: point(16.6,19.2), look: point(11.6,32), site: 'A' },
    { at: point(21.3,23.7), look: point(23,35.4), site: 'A' },
    { at: point(53.2,21), look: point(51.2,35), site: 'B' },
    { at: point(59.9,25.5), look: point(59,34), site: 'B' },
    { at: point(41.5,29), look: point(40,47), site: 'mid' }
  ],
  routes: {
    A: [ [point(26.8,48),point(10.8,34.6),point(12,26.8)], [point(32.1,47),point(31.6,31.2),point(22,28.4)] ],
    B: [ [point(47.5,48.3),point(58,34),point(57.5,27.4)], [point(39,48),point(39,34),point(43,29.5),point(48.8,28)] ]
  },
  labels: [
    ['CT 后场',36,5],['A 长道',10.5,34],['中路',34,33],['B 短道',57.5,37],
    ['连接道',41.5,13.6],['T 集结区',39.6,60.7]
  ],
  floors: [
    rect(9.7,13.6,14.4,16.1,'yard'), rect(48.5,15,16.9,13.4,'yard'),
    rect(8.9,30,11.1,5.7,'dock'), rect(44,45.6,16,4.3,'dock'),
    rect(23,11,25,4,'lane'), rect(29.5,27.5,7.1,9.3,'dock'),
    rect(34,54.5,12.5,6.7,'yard'), rect(30.5,4.3,11,6.2,'dock')
  ]
}

export const range = {
  id: 'range',
  name: '战斗实验场',
  w: 43, h: 26,
  walls: [
    rect(0,0,43,1,'wall'), rect(0,25,43,1,'wall'), rect(0,1,1,24,'wall'), rect(42,1,1,24,'wall'),
    rect(14,3.5,5,5,'roof','观察室'), rect(20,11,3,6,'container'),
    rect(29,16,4,4.2,'crate'), rect(32,4,4,2.3,'container'), rect(10,18,4,2,'crate')
  ],
  sites: {},
  spawn: { CT: [point(8,13)], T: [point(27,8),point(34,13),point(37,21),point(27,21),point(38,5)] },
  labels: [['25 M',34,23.5],['测试席',8,15]],
  floors: [rect(3,9.5,37,6.5,'yard'),rect(4,3,7,20,'dock')]
}

export const corners = ({ x, y, w, h }) => [point(x,y), point(x+w,y), point(x+w,y+h), point(x,y+h)]
export const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
