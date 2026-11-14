import { describe, expect, test } from 'bun:test';
import { findPercentClaims } from './unmeasured-percent-claims';

/**
 * Vocabulary contract of the percentage gate: one sample per recognised word, so that dropping a
 * word from a gate regex fails a test here instead of silently letting a claim through.
 */
const flagged = (line: string): boolean => findPercentClaims(line).length > 0;
const list = (csv: string): string[] => csv.split(',').map((word) => word.trim());

describe('effect verbs followed by a percentage', () => {
  test.each(
    list(
      'raise,raises,raised,raising,increase,increases,increased,increasing,reduce,reduces,reduced,reducing,reduction,' +
        'save,saves,saved,saving,savings,cut,cuts,cutting,slash,slashes,slashed,slashing,shave,shaves,shaved,shaving,' +
        'trim,trims,trimmed,trimming,shrink,shrinks,shrinking,lower,lowers,lowered,lowering,decrease,decreases,' +
        'decreased,decreasing,improve,improves,improved,improving,improvement,boost,boosts,boosted,boosting,speed up,' +
        'speeds up,speeded up,speeding up,speed-up,speedup,faster,quicker,soar,soars,soared,soaring,surge,surges,' +
        'surged,surging,skyrocket,skyrockets,skyrocketed,skyrocketing,leap,leaps,leaped,leaping',
    ),
  )('flags "%s latency by 40%"', (verb) => {
    expect(flagged(`${verb} latency by 40%`)).toBe(true);
  });

  test.each(
    list(
      '降低,降,减少,减,节省,节约,省下,省,缩减,缩短,削减,压降,提升,提高,提速,加速,加快,骤降,暴降,直降,立降,下降,飙升,' +
        '飙涨,暴涨,猛增,激增,跃升,增长,少',
    ),
  )('flags "%s延迟 40%"', (verb) => {
    expect(flagged(`${verb}延迟 40%`)).toBe(true);
  });

  test.each(list('削減,節約,短縮,向上,高速化,軽減,改善,低減,절감,감소,단축,향상,절약,개선,줄,빨라'))(
    'flags "%s" on either side of a Japanese or Korean percentage',
    (word) => {
      expect(flagged(`${word} 40%`)).toBe(true);
      expect(flagged(`40% ${word}`)).toBe(true);
    },
  );
});

describe('a percentage followed by an effect noun', () => {
  test.each(
    list(
      'faster,quicker,fewer,less,smaller,cheaper,lower,higher,better,reduction,saving,savings,saved,speedup,' +
        'improvement,increase,boost,gain,uplift,lift,drop,decrease,shorter,leaner,off,overhead',
    ),
  )('flags "a 40%% %s"', (noun) => {
    expect(flagged(`a 40% ${noun}`)).toBe(true);
  });

  test.each(list('more,token,cost,size,latency,bandwidth,CPU,memory,performance,extra'))(
    'flags "40%% %s savings"',
    (filler) => {
      expect(flagged(`40% ${filler} savings`)).toBe(true);
    },
  );

  test.each(list('提速,加速,节省,降低,减少,缩短,更快,更少,更省,更小,提升,提高,缩减,下降,削减,算力,成本,开销,体积,带宽'))(
    'flags "40%% %s"',
    (noun) => {
      expect(flagged(`40% ${noun}`)).toBe(true);
    },
  );
});

describe('named rates with a value', () => {
  test.each(
    list(
      'success,hit,pass,conversion,retention,error,failure,completion,detection,block,blocking,reuse,adoption,' +
        'resolution,false-positive,false positive,false-negative,false negative',
    ),
  )('flags "%s rate of 85%%"', (name) => {
    expect(flagged(`the ${name} rate of 85%`)).toBe(true);
    expect(flagged(`the ${name} rates of 85%`)).toBe(true);
  });

  test.each(list('accuracy,recall,precision,uptime,availability,reliability'))('flags "%s of 85%%"', (name) => {
    expect(flagged(`${name} of 85%`)).toBe(true);
  });

  test.each(
    list(
      '成功率,命中率,准确率,準確率,精确率,精確率,召回率,可用性,可用率,可靠性,稼働率,가용성,신뢰성,通过率,通過率,转化率,轉化率,' +
        '留存率,错误率,錯誤率,失败率,失敗率,拦截率,攔截率,识别率,識別率,完成率,采纳率,採納率,复用率,複用率,误报率,誤報率,' +
        '漏报率,漏報率,解决率,解決率,正解率,再現率,エラー率,성공률,적중률,정확도,재현율,통과율,오류율,실패율',
    ),
  )('flags "%s 85%%"', (name) => {
    expect(flagged(`${name} 85%`)).toBe(true);
  });

  test.each(list('成功率,命中率,准确率,可靠性'))('flags "85%% %s" with the percentage first', (name) => {
    expect(flagged(`85% 的${name}`)).toBe(true);
  });
});

describe('thresholds, bars and statistical terms are not results', () => {
  test.each(
    list('below,above,under,over,exceeds,exceed,at least,at most,less than,more than,threshold of,default of,≥,≤,<,>'),
  )('keeps "success rate %s 30%%"', (comparator) => {
    expect(flagged(`success rate ${comparator} 30%`)).toBe(false);
  });

  test.each(
    list('at least,at most,below,above,under,over,more than,less than,no more than,no less than,≥,≤,<,>'),
  )('keeps "%s 70%% success rate"', (comparator) => {
    expect(flagged(`needs ${comparator} 70% success rate`)).toBe(false);
  });

  test.each(list('至少,至多,低于,高于,超过,不足,不低于,不超过'))('keeps "%s 70%% 成功率"', (comparator) => {
    expect(flagged(`${comparator} 70% 成功率`)).toBe(false);
  });

  test.each(
    list(
      '低于,低於,高于,高於,少于,少於,多于,多於,大于,大於,小于,小於,不足,不到,不满,不滿,超过,超過,至少,至多,不超过,不低于,' +
        '阈值,閾值,门槛,門檻,上限,下限,默认,預設,초과,≥,≤,<,>',
    ),
  )('keeps "成功率%s 30%%"', (gap) => {
    expect(flagged(`成功率${gap} 30%`)).toBe(false);
  });

  test.each(list('未満,以下,以上,以内,以內,미만,이하,이상,이내'))('keeps "成功率 30%% %s"', (tail) => {
    expect(flagged(`成功率 30% ${tail}`)).toBe(false);
  });

  test.each(['confidence', 'CI'])('keeps "accuracy at 95%% %s"', (term) => {
    expect(flagged(`accuracy at 95% ${term}`)).toBe(false);
  });

  test.each(['置信区间', '信賴區間', '信頼区間', '信赖区间', '신뢰구간'])('keeps "准确率 95%% %s"', (term) => {
    expect(flagged(`准确率 95% ${term}`)).toBe(false);
  });

  test.each(list('below,above,under,over,exceeds,exceed,at least,≥'))('keeps "coverage %s 95%%"', (comparator) => {
    expect(flagged(`test coverage ${comparator} 95%`)).toBe(false);
    expect(flagged(`coverage is ${comparator} 95%`)).toBe(false);
    expect(flagged(`unit and e2e coverage are ${comparator} 95%`)).toBe(false);
  });

  test.each(list('低于,高于,不足,超过,达到,至少,≥'))('keeps "覆盖率%s 90%%"', (comparator) => {
    expect(flagged(`测试覆盖率${comparator} 90%`)).toBe(false);
  });

  test.each(list('below,under,beneath,less than'))('keeps "drops %s 30%%"', (comparator) => {
    expect(flagged(`quality drops ${comparator} 30%`)).toBe(false);
  });
});

describe('other claim shapes', () => {
  test.each(list('requests,cases,sites,queries,messages,calls,sessions'))('flags "40%% of %s"', (noun) => {
    expect(flagged(`40% of ${noun}`)).toBe(true);
  });

  test.each(list('页面,请求,场景,案例,站点,消息,会话,调用'))('flags "40%% 的%s"', (noun) => {
    expect(flagged(`40% 的${noun}`)).toBe(true);
  });

  test.each(list('accurate,precise,reliable,efficient,effective,productive'))('flags "40%% %s"', (adjective) => {
    expect(flagged(`40% ${adjective}`)).toBe(true);
  });

  test.each(list('up to,as much as,as high as'))('flags "%s 40%%"', (lead) => {
    expect(flagged(`supports ${lead} 40%`)).toBe(true);
  });

  test.each(list('drop,drops,dropped,fell,fall,falls,plunged,collapsed'))('flags "%s 40%%"', (verb) => {
    expect(flagged(`quality ${verb} 40%`)).toBe(true);
  });

  test.each(list('高达,最高,最高可'))('flags "%s 40%%"', (lead) => {
    expect(flagged(`${lead} 40%`)).toBe(true);
  });

  test.each(list('暴跌,骤跌,跌至,跌幅,跌'))('flags "%s 40%%"', (verb) => {
    expect(flagged(`质量${verb} 40%`)).toBe(true);
  });

  test.each(list('测试,单元,语句,行,分支,代码'))('flags "%s覆盖率 90%%" and "%s覆盖 90%%"', (kind) => {
    expect(flagged(`${kind}覆盖率 90%`)).toBe(true);
    expect(flagged(`${kind}覆盖 90%`)).toBe(true);
    expect(flagged(`90% ${kind}覆盖`)).toBe(true);
  });

  test.each(['+85%', '＋85%', '-85%', '−85%', '–85%', '↑ 85%', '↓ 85%', '⬆ 85%', '⬇ 85%', '▲ 85%', '▼ 85%'])(
    'flags the signed or arrowed delta "tokens %s"',
    (delta) => {
      expect(flagged(`tokens ${delta}`)).toBe(true);
    },
  );

  test.each(['precision', 'availability', 'accuracy', 'uptime', 'reliability', 'coverage'])(
    'flags a bare 100%% next to "%s"',
    (word) => {
      expect(flagged(`100% ${word}`)).toBe(true);
    },
  );

  test.each(['准确率 100%', '精确率 100%', '可靠性 100%', '可用性 100%', '覆盖率 100%'])(
    'flags a bare 100%% in "%s"',
    (line) => {
      expect(flagged(line)).toBe(true);
    },
  );
});

describe('verbs that name a setting rather than a result', () => {
  test.each(list('降低,减少,缩减,削减,压降,骤降,暴降,直降,立降,下降'))('flags "延迟%s至 40%%"', (verb) => {
    expect(flagged(`延迟${verb}至 40%`)).toBe(true);
  });

  test.each(['CPU 降至 40%', '配额减至 40%', '流量降级 40%', '旧记忆降权 40%'])('keeps "%s"', (line) => {
    expect(flagged(line)).toBe(false);
  });

  test.each(['少量请求占 40%', '少数用户占 40%', '少许 40%', '少于 40%', '少於 40%', '至少 40%', '最少 40%'])(
    'keeps "%s": 少 is a quantity word here, not a reduction',
    (line) => {
      expect(flagged(line)).toBe(false);
    },
  );
});

describe('the quoted claim spans the whole phrase', () => {
  test.each([
    ['质量暴跌 40%', '暴跌 40%'],
    ['质量骤跌 40%', '骤跌 40%'],
    ['质量跌至 40%', '跌至 40%'],
    ['质量跌幅 40%', '跌幅 40%'],
    ['最高可达 40%', '最高可达 40%'],
    ['最高可降 40%', '最高可降 40%'],
    ['最高可省 40%', '最高可省 40%'],
    ['最高可节省 40%', '最高可节省 40%'],
    ['最高达 40%', '最高达 40%'],
  ])('quotes "%s" as "%s"', (line, quoted) => {
    expect(findPercentClaims(line).map((claim) => claim.text)).toEqual([quoted]);
  });
});

describe('a phrase ends at a sentence end, not at a dot inside a token', () => {
  test.each([
    ['verb', 'raised the GPT-5.6 score by 30%'],
    ['verb', 'cuts api.example.com round trips by 30%'],
    ['verb', 'v1.2 reduces startup work by 30%'],
    ['rate noun', 'the error rate on v1.2 was 85%'],
    ['drop', 'quality dropped on v1.2 by 40%'],
    ['coverage', 'coverage on v1.2 reached 92%'],
  ])('flags the %s phrase "%s"', (_shape, line) => {
    expect(flagged(line)).toBe(true);
  });

  test.each([
    ['verb', 'It reduces cost. Compress at 50% of the window'],
    ['verb', 'It reduces cost... Compress at 50% of the window'],
    ['rate noun', 'Track the hit rate. Compress at 85%'],
    ['drop', 'The cache dropped. Compress at 50%'],
    ['coverage', 'See the coverage report. Compress at 50%'],
  ])('keeps the %s phrase "%s": the next sentence is another claim scope', (_shape, line) => {
    expect(flagged(line)).toBe(false);
  });
});
