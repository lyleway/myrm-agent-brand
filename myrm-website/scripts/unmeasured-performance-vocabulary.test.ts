import { describe, expect, test } from 'bun:test';
import { appendUnmeasuredPerformanceViolations, findPerformanceClaims } from './unmeasured-performance-claims';

/**
 * Vocabulary contract of the performance gate: one sample per recognised word, so that dropping a
 * word from a gate regex fails a test here instead of silently letting a claim through.
 */
const flagged = (line: string): boolean => findPerformanceClaims(line).length > 0;
const list = (csv: string): string[] => csv.split(',').map((word) => word.trim());

describe('latency figures', () => {
  test.each(list('ms,μs,µs,milliseconds,microseconds,毫秒,微秒,ミリ秒,マイクロ秒,밀리초,마이크로초'))(
    'flags 40 %s',
    (unit) => {
      expect(flagged(`responds in 40 ${unit}`)).toBe(true);
    },
  );

  test.each(list('s,sec,seconds,秒,초'))('flags "about 3 %s"', (unit) => {
    expect(flagged(`finishes in about 3 ${unit}`)).toBe(true);
  });

  test.each(['~', '≈', 'about ', 'around ', 'roughly ', 'approximately ', 'under ', 'within ', 'less than ', '<', '<=', '<= ', '&lt;', '≤'])(
    'flags the bound "%s" before the seconds',
    (bound) => {
      expect(flagged(`finishes in ${bound}3 seconds`)).toBe(true);
    },
  );

  test.each(['约', '約', '低于', '不到', '약 '])('flags the bound "%s" before the seconds', (bound) => {
    expect(flagged(`finishes in ${bound}3 秒`)).toBe(true);
  });

  test.each(['3-5', '3–5', '3~5', '3〜5', '3～5', '2±1'])('flags the range %s seconds', (range) => {
    expect(flagged(`finishes in ${range} seconds`)).toBe(true);
  });

  test.each(['以内', '以內', '内', '以下', '未満'])('flags 3 秒%s', (tail) => {
    expect(flagged(`finishes in 3 秒${tail}`)).toBe(true);
  });

  test.each(['이내', '미만', '이하'])('flags 3 초%s', (tail) => {
    expect(flagged(`finishes in 3 초 ${tail}`)).toBe(true);
  });

  test.each([
    'sub-second response',
    'subsecond response',
    'sub-millisecond response',
    'submillisecond response',
    'under a second',
    'within a second',
    'less than a second',
    'under one second',
    'within one millisecond',
    '亚秒级响应',
    '亚毫秒级响应',
    '一秒内完成',
    '一秒钟以内完成',
    '两秒之内完成',
    'サブ秒の応答',
    '서브초 응답',
  ])('flags the numberless bound "%s"', (line) => {
    expect(flagged(line)).toBe(true);
  });
});

describe('multiples with a sign', () => {
  test.each(['3x', '3×', '~3x', '3-5x', '3倍', '3 배'])('flags %s next to an effect word', (multiple) => {
    expect(flagged(`${multiple} faster`)).toBe(true);
  });

  test.each(
    list(
      'faster,quicker,speed,acceleration,cheaper,cost,costs,reduction,cut,cuts,saving,save,saves,fewer,smaller,' +
        'compression,memory,bloat,overhead,throughput,latency,footprint,shrink',
    ),
  )('flags "3x %s"', (word) => {
    expect(flagged(`up to 3x ${word}`)).toBe(true);
  });

  test.each(list('提速,加速,降低,节省,成本,更快,压缩,内存,开销,体积,缩短,倍速,减少,提升,瘦身,膨胀'))(
    'flags "3x %s"',
    (word) => {
      expect(flagged(`3x ${word}`)).toBe(true);
    },
  );

  test.each(list('高速,削減,短縮,圧縮,軽減,向上,コスト,メモリ,절감,단축,압축,빨라,감소,향상,비용,팽창'))(
    'flags "3x %s"',
    (word) => {
      expect(flagged(`3x ${word}`)).toBe(true);
    },
  );

  test.each(['3x usage', '10x more usage', '3× 用量', '3x productivity'])(
    'keeps "%s": a benefit word alone does not make a signed multiple a claim',
    (line) => {
      expect(flagged(line)).toBe(false);
    },
  );
});

describe('multiples without a sign', () => {
  test.each(list('as,more,less,fewer,faster,slower,cheaper,smaller,larger,bigger,higher,lower,quicker,better'))(
    'flags "3 times %s"',
    (comparative) => {
      expect(flagged(`uses 3 times ${comparative} memory`)).toBe(true);
    },
  );

  test.each(['pays back the cost 3 times over', 'costs 3 times the memory'])('flags "%s"', (line) => {
    expect(flagged(line)).toBe(true);
  });

  test.each(list('two,three,four,five,six,seven,eight,nine,ten,dozens of,hundreds of,thousands of'))(
    'flags "%s times faster"',
    (count) => {
      expect(flagged(`${count} times faster`)).toBe(true);
    },
  );

  test.each(list('several,multiple,many'))('flags "%s times faster"', (quantity) => {
    expect(flagged(`${quantity} times faster`)).toBe(true);
  });

  test.each(list('3,two,three,four,five,six,seven,eight,nine,ten,several,multiple,many,dozens of,hundreds of'))(
    'flags "%s-fold" and "%sfold" reductions',
    (count) => {
      expect(flagged(`a ${count}-fold reduction in memory`)).toBe(true);
      expect(flagged(`a ${count}fold reduction in memory`)).toBe(true);
    },
  );

  test.each(
    list(
      'doubles,doubled,doubling,triples,tripled,tripling,quadruples,quadrupled,quadrupling,halves,halved,halving',
    ),
  )('flags "%s throughput"', (verb) => {
    expect(flagged(`${verb} throughput`)).toBe(true);
  });

  test.each([
    'double the throughput',
    'triple the throughput',
    'halve the cost',
    'half the memory',
    'cuts cost in half',
    'cost reduced by half',
    'twice as fast',
    'twice the memory',
    'an order of magnitude faster',
    'orders of magnitude cheaper',
  ])('flags "%s"', (line) => {
    expect(flagged(line)).toBe(true);
  });

  test.each(list('two,both,the,equal,other,these,those,left,right,top,bottom,upper,lower,its,their,our,your'))(
    'keeps the noun in "%s halves share one cost summary"',
    (determiner) => {
      expect(flagged(`${determiner} halves share one cost summary`)).toBe(false);
    },
  );

  test('keeps "halves of" followed by the thing that is split', () => {
    expect(flagged('swaps halves of the memory map')).toBe(false);
  });

  test.each(list('翻倍,翻番,倍增,成倍,数倍,數倍,几倍,幾倍,十倍,百倍,千倍,万倍,减半,減半,折半,对半,腰斩,腰斬'))(
    'flags "成本%s"',
    (idiom) => {
      expect(flagged(`成本${idiom}`)).toBe(true);
    },
  );

  test.each(list('倍増,半減'))('flags "コストが%s"', (idiom) => {
    expect(flagged(`コストが${idiom}`)).toBe(true);
  });

  test.each(list('두 배,두배,세 배,네 배,수 배,절반'))('flags "비용이 %s"', (idiom) => {
    expect(flagged(`비용이 ${idiom}`)).toBe(true);
  });

  test.each(
    list(
      'fast,quick,productivity,efficiency,conversion,performance,accuracy,quality,output,revenue,sales,growth,' +
        'engagement,retention,token,tokens,bill,spend,usage,consumption,price',
    ),
  )('flags "doubles your %s"', (benefit) => {
    expect(flagged(`doubles your ${benefit}`)).toBe(true);
  });

  test.each(list('效率,效能,生产力,产能,产出,转化,性能,速度,质量,准确,收益,收入,销量,增长,消耗,耗费,费用,账单,价格,用量,开支'))(
    'flags "%s翻倍"',
    (benefit) => {
      expect(flagged(`${benefit}翻倍`)).toBe(true);
    },
  );

  test.each(list('効率,生産性,性能,速度,品質,収益,売上,消費'))('flags "%sが倍増"', (benefit) => {
    expect(flagged(`${benefit}が倍増`)).toBe(true);
  });

  test.each(list('효율,생산성,성능,속도,품질,수익,매출,소비'))('flags "%s이 두 배"', (benefit) => {
    expect(flagged(`${benefit}이 두 배`)).toBe(true);
  });

  test.each(list('backoff,back-off,retry,retries,timeout,time-out,timeouts,interval,cooldown,cool-down,jitter,TTL'))(
    'keeps "the %s doubles" as a configured rule',
    (setting) => {
      expect(flagged(`the ${setting} doubles to cut cost`)).toBe(false);
    },
  );

  test.each(list('退避,重试,超时,间隔,冷却,抖动'))('keeps "%s翻倍" as a configured rule', (setting) => {
    expect(flagged(`${setting}翻倍以节省成本`)).toBe(false);
  });

  test.each(list('バックオフ,リトライ,タイムアウト,間隔'))('keeps "%sが倍増" as a configured rule', (setting) => {
    expect(flagged(`${setting}が倍増してコストを削減`)).toBe(false);
  });

  test.each(list('백오프,재시도,타임아웃,간격'))('keeps "%s이 두 배" as a configured rule', (setting) => {
    expect(flagged(`${setting}이 두 배가 되어 비용 절감`)).toBe(false);
  });
});

describe('configured values are not results', () => {
  test.each(
    list(
      'timeout,time-out,timeouts,deadline,debounce,throttle,backoff,back-off,interval,delay,window,TTL,SLO,SLA,' +
        'budget,cap,caps,capped,limit,poll,retry,retries,sleep,wait,waits,waiting,grace,cooldown,cool-down,expiry,' +
        'lease,heartbeat,tick,jitter,configurable,setting,threshold,tolerance,settle,animation,duration,fade,' +
        'transition,dwell,stagger,every,typing,click,scroll,pause,pauses,multiplier,tier,per-char,perchar,' +
        'safety net,boost,stall,undo,keep-alive,keepalive,valid for,retention',
    ),
  )('keeps "%s: 300 ms"', (word) => {
    expect(flagged(`${word}: 300 ms`)).toBe(false);
  });

  test.each(
    list(
      '超时,截止,防抖,消抖,节流,退避,轮询,间隔,窗口,预算,上限,可配置,等待,重试,心跳,宽限,冷却,过期,租约,抖动,阈值,容忍,打字,' +
        '点击,停顿,滚轮,动画,过渡,时长,周期,倍率,乘子,档位,保活,撤销,有效期',
    ),
  )('keeps "%s: 300 毫秒"', (word) => {
    expect(flagged(`${word}：300 毫秒`)).toBe(false);
  });

  test.each(
    list(
      'タイムアウト,デバウンス,スロットル,スロットリング,バックオフ,間隔,ウィンドウ,待機,リトライ,しきい値,上限,' +
        'アニメーション,猶予,倍率,キープアライブ,元に戻',
    ),
  )('keeps "%s: 300 ミリ秒"', (word) => {
    expect(flagged(`${word}：300 ミリ秒`)).toBe(false);
  });

  test.each(list('타임아웃,디바운스,스로틀,백오프,간격,윈도우,대기,재시도,임계,상한,배율'))(
    'keeps "%s: 300 밀리초"',
    (word) => {
      expect(flagged(`${word}: 300 밀리초`)).toBe(false);
    },
  );

  test.each([
    'default 300 ms',
    'defaults to 300 ms',
    'default of 300 ms',
    'default is 300 ms',
    'default = 300 ms',
    'default: 300 ms',
    'default：300 ms',
    '默认值 300 ms',
    '默认为 300 ms',
    '默认是 300 ms',
    '默认 300 ms',
    '既定値は 300 ms',
    '既定 300 ms',
    '기본값은 300 ms',
    '기본 300 ms',
    '300 ms by default',
    '300 ms default',
    '300 ms 默认',
    '300 ms 既定',
    '300 ms 기본',
  ])('keeps "%s"', (line) => {
    expect(flagged(line)).toBe(false);
  });
});

describe('absolute statements', () => {
  test.each([
    'zero false positive',
    'zero false positives',
    '0 false positives',
    'no false kill',
    'no false kills',
    'zero false alarm',
    'zero false alarms',
    'zero false negative',
    'zero false negatives',
    '零误杀',
    '零誤殺',
    '零误报',
    '零誤報',
    '零误伤',
    '零誤傷',
    '0误报',
    '0 误报',
    '零语法错误',
    '0 语法错误',
    'zero syntax error',
    'zero syntax errors',
    '0 syntax errors',
    '誤検知ゼロ',
    '誤検出ゼロ',
    '誤報ゼロ',
    '오탐 0',
    '오탐 제로',
    '오탐 없음',
    'zero latency',
    'zero delay',
    'zero lag',
    '0 latency',
    'null latency',
    'keine Latenz',
    'keine Verzögerung',
    'zero downtime',
    'no downtime',
    '0 downtime',
    'zero data loss',
    'no data loss',
    'zero data-loss',
    '零停机',
    '零停機',
    '零宕机',
    '零宕機',
    '零数据丢失',
    '零數據丟失',
    'ダウンタイムゼロ',
    'ゼロダウンタイム',
    'データ損失ゼロ',
    'データ消失ゼロ',
    '다운타임 0',
    '다운타임 제로',
    '다운타임 없음',
    '데이터 손실 0',
    '데이터 손실 제로',
    '데이터 손실 없음',
    '零延迟',
    '零延遲',
    '零时延',
    '零時延',
    '零延时',
    '零延時',
    '零卡顿',
    '零卡頓',
    '遅延ゼロ',
    'レイテンシゼロ',
    'ゼロレイテンシ',
    'ゼロ遅延',
    '제로 레이턴시',
    '제로레이턴시',
    '지연 제로',
    '지연제로',
    '지연 시간 0',
    '지연 시간 제로',
    '지연 시간 없음',
  ])('flags "%s"', (line) => {
    expect(flagged(line)).toBe(true);
  });
});

describe('markdown fences', () => {
  const sample = '```\nresponds in 40 ms\n```';
  const tildeFence = '~~~\nresponds in 40 ms\n~~~';

  test.each([sample, tildeFence])('skips fenced sample output in a markdown page', (content) => {
    const errors: string[] = [];
    appendUnmeasuredPerformanceViolations(content, 'page.md', errors);
    expect(errors).toEqual([]);
  });

  test('reports the same figure outside a fence and in a non-markdown file', () => {
    const errors: string[] = [];
    appendUnmeasuredPerformanceViolations('responds in 40 ms', 'page.md', errors);
    appendUnmeasuredPerformanceViolations(tildeFence, 'locale.json', errors);
    expect(errors).toHaveLength(2);
  });
});
