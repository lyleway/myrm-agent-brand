import { describe, expect, test } from 'bun:test';
import { findUnnamedCompetitorClaims } from './unnamed-competitor-claims';

/**
 * Vocabulary contract of the unnamed-competitor gate: one sample per recognised word, so that dropping a
 * word from a gate regex fails a test here instead of silently letting a claim through.
 */
const flagged = (line: string): boolean => findUnnamedCompetitorClaims(line).length > 0;
const list = (csv: string): string[] => csv.split(',').map((word) => word.trim());

const NOUNS = list('agent,assistant,framework,product,platform,solution,system,vendor,tool,architecture,app,runtime');
const MODIFIERS = list('open-source,cloud,AI,coding,agent,Agent,memory,CLI,desktop,hosted,chat,personal');

describe('English competitor subjects', () => {
  test.each(
    list(
      'only,just,merely,simply,either,often,usually,typically,generally,naively,always,never,rarely,market,lack,lacks,' +
        'miss,skip,skips,force,forces,require,requires,rely,relies,offer,offers,show,shows,ship,ships,treat,treats,' +
        "make,makes,suggest,suggests,don't,doesn't,cannot,can't,fail,fails,bind,binds,lock,locks,ignore,ignores," +
        'leave,leaves,restart,restarts,kill,kills,put,puts,run,runs,do not,does not,have no,has no',
    ),
  )('flags "competitors %s"', (verb) => {
    expect(flagged(`competitors ${verb} it`)).toBe(true);
    expect(flagged(`competitors' ${verb} it`)).toBe(true);
    expect(flagged(`a rival ${verb} it`)).toBe(true);
  });

  test.each(list('tool,tools,agent,agents,framework,frameworks,platform,platforms,orchestration,default,defaults'))(
    'flags "competitor %s"',
    (noun) => {
      expect(flagged(`competitor ${noun}`)).toBe(true);
    },
  );

  test.each(list('unlike,versus,vs.,than,beyond,beat,beats,crush,crushes,outperform,outperforms,outperforming,compared to,compared with,against'))(
    'flags "%s competitors"',
    (word) => {
      expect(flagged(`Myrm is simpler ${word} competitors`)).toBe(true);
      expect(flagged(`Myrm is simpler ${word} most rivals`)).toBe(true);
    },
  );

  test.each(list('most,many,all,any,other,every,typical,the'))('flags "unlike %s competitors"', (quantifier) => {
    expect(flagged(`unlike ${quantifier} competitors`)).toBe(true);
  });

  test.each(list('every,all,most,many,some'))('flags "%s competitors"', (quantifier) => {
    expect(flagged(`${quantifier} competitors fall short`)).toBe(true);
  });

  test.each(['no competitor', 'no competitors', 'no rival', 'no rivals'])('flags "%s"', (phrase) => {
    expect(flagged(`${phrase} does this`)).toBe(true);
  });

  test.each(list('agent,assistant,framework,product,platform,system,vendor,tool'))('flags "competing %s"', (noun) => {
    expect(flagged(`competing ${noun}s hide this`)).toBe(true);
    expect(flagged(`competing open-source ${noun}s hide this`)).toBe(true);
  });

  test('keeps "competing solutions" that name rival outputs inside one task, not rival products', () => {
    expect(flagged('N agents generate competing solutions and the user picks one')).toBe(false);
  });

  test.each(list('competitor,competitors,rival,rivals'))('flags "common %s"', (noun) => {
    expect(flagged(`the common ${noun} here`)).toBe(true);
  });

  test.each(list('failure,failures,pain,pains,weakness,weaknesses,limitation,limitations,gap,gaps'))(
    'flags "competitor %s"',
    (noun) => {
      expect(flagged(`a competitor ${noun} we avoid`)).toBe(true);
    },
  );
});

describe('English generic contrast subjects', () => {
  test.each(NOUNS)('flags "Most %ss" opening a sentence', (noun) => {
    expect(flagged(`Most ${noun}s are closed`)).toBe(true);
  });

  test.each(MODIFIERS)('flags "Most %s agents"', (modifier) => {
    expect(flagged(`Most ${modifier} agents are closed`)).toBe(true);
  });

  test.each(list('most,many,some,typical,traditional,conventional,legacy,other'))('flags "%s agents" opening a sentence', (word) => {
    expect(flagged(`${word} agents are closed`)).toBe(true);
  });

  test.each(['.', '!', '?', ';', ':', '|', '>', '—', '–', ',', '(', '"', '“', '”', '’', ')', ']', '*'])(
    'flags a generic subject after the boundary "%s"',
    (boundary) => {
      expect(flagged(`Myrm stays open${boundary} most agents are closed`)).toBe(true);
    },
  );

  test.each(list('that,which,while,whereas,than,unlike,but'))('flags a generic subject after "%s"', (word) => {
    expect(flagged(`Myrm stays open ${word} legacy agents are closed`)).toBe(true);
  });

  test('flags a generic subject right after a bold marker', () => {
    expect(flagged('**Most agents** are closed')).toBe(true);
  });

  test.each(list('in,for,across,than,unlike,versus'))('flags "%s traditional agents"', (preposition) => {
    expect(flagged(`Myrm differs ${preposition} traditional agents`)).toBe(true);
  });

  test.each(list('most,some,traditional,conventional,typical'))('flags "unlike %s agents"', (word) => {
    expect(flagged(`Myrm differs unlike ${word} agents`)).toBe(true);
  });

  test.each(
    list(
      "do not,does not,don't,doesn't,cannot,can't,lack,miss,skip,fail,never,only,just,still,support,offer,have,ship," +
        'treat,make,require,rely,leave,kill,force,bind,lock,restart,ignore,show,suggest',
    ),
  )('flags "most agents %s" in the middle of a sentence', (verb) => {
    expect(flagged(`Myrm helps because most agents ${verb} it`)).toBe(true);
    expect(flagged(`Myrm helps because many agents ${verb} it`)).toBe(true);
    expect(flagged(`Myrm helps because some agents ${verb} it`)).toBe(true);
  });

  test.each(
    list(
      'approach,approaches,method,methods,solution,solutions,system,systems,framework,frameworks,product,products,tool,' +
        'tools,platform,platforms,agent,agents,assistant,assistants,architecture,architectures,design,designs,' +
        'implementation,implementations,interface,interfaces,verifier,verifiers,SaaS,deployment,deployments',
    ),
  )('flags "traditional %s"', (noun) => {
    expect(flagged(`Myrm replaces the traditional ${noun}`)).toBe(true);
    expect(flagged(`Myrm replaces the conventional ${noun}`)).toBe(true);
    expect(flagged(`Myrm replaces the typical ${noun}`)).toBe(true);
    expect(flagged(`Myrm replaces the traditional hand-built ${noun}`)).toBe(true);
  });

  test.each(['traditional workflow', 'traditional workflows', 'conventional manual workflows'])('flags "%s"', (phrase) => {
    expect(flagged(`Myrm replaces ${phrase}`)).toBe(true);
  });

  test.each(list('agent,agents,vendor,vendors,platform,platforms,giant,giants,assistant,assistants,service,services'))(
    'flags "centralized %s"',
    (noun) => {
      expect(flagged(`unlike centralized ${noun}`)).toBe(true);
      expect(flagged(`Myrm replaces centralised commercial ${noun}`)).toBe(true);
    },
  );
});

describe('English exclusivity and superlatives', () => {
  test.each(list('ships,ship,offers,offer,provides,provide,delivers,deliver,is,are'))('flags "%s the only"', (verb) => {
    expect(flagged(`Myrm ${verb} the only checkpoint tree`)).toBe(true);
  });

  test.each([
    'industry-first',
    'industry first',
    'industry-leading',
    'industry-exclusive',
    'world-first',
    'first-of-its-kind',
    'unrivaled',
    'unrivalled',
    'unparalleled',
    'unmatched',
    'second to none',
    'the only one',
    'the only tool',
    'the only product',
    'the only agent',
    'the only platform',
    'the only framework',
    'the only solution',
    'the only system',
    'only Myrm',
    'Myrm-only',
    'no other agent',
    'no other tools',
    'no other product',
    'no other framework',
    'no other platform',
    'no other solution',
    'no other system',
    'nobody else',
    'no one else',
    'Myrm-exclusive',
    'industry-exclusive',
    'market-exclusive',
    'exclusive to Myrm',
    'exclusive for us',
  ])('flags "%s"', (phrase) => {
    expect(flagged(`This is ${phrase} here`)).toBe(true);
  });

  test.each(list('snapshot,rollback,engine,technology,design,capability,feature,mechanism,architecture'))(
    'flags "our exclusive %s"',
    (noun) => {
      expect(flagged(`our exclusive ${noun}`)).toBe(true);
      expect(flagged(`an exclusive fast ${noun}`)).toBe(true);
    },
  );
});

describe('Chinese competitor and generic subjects', () => {
  const COMPETITORS = list('竞品,竞争对手,友商,同行');

  test.each(
    list(
      '都,普遍,通常,往往,常常,经常,大多,多数,基本,只,仅,还,却,并,没有,没,无,缺,不,要么,必须,需要,依赖,强制,绑定,锁,把,将,让,给,靠,用,做,会,能,已,' +
        '一般,一律,是,有,喜欢,爱,擅长,主打,宣传,声称,号称',
    ),
  )('flags "竞品%s"', (predicate) => {
    for (const noun of COMPETITORS) {
      expect(flagged(`${noun}${predicate}这个功能`)).toBe(true);
    }
    expect(flagged(`竞品们${predicate}这个功能`)).toBe(true);
  });

  test.each(list('比,像,对比,相比,不同于,区别于,超越,碾压,胜过,优于,领先,对标'))('flags "%s竞品"', (word) => {
    for (const noun of COMPETITORS) {
      expect(flagged(`Myrm ${word}${noun}`)).toBe(true);
    }
    expect(flagged(`Myrm ${word}所有竞品`)).toBe(true);
    expect(flagged(`Myrm ${word}其他竞品`)).toBe(true);
  });

  test.each(list('各家,所有,大多数,多数,普遍,多家'))('flags "%s竞品"', (quantifier) => {
    expect(flagged(`${quantifier}竞品都这样`)).toBe(true);
  });

  test.each(['竞品式', '竞品通病', '无竞品', '没有竞品'])('flags "%s"', (phrase) => {
    expect(flagged(`这是${phrase}的做法`)).toBe(true);
  });

  test.each(list('在,于'))('flags "%s竞品中" as a place where competitors do something', (preposition) => {
    for (const place of list('中,里,那边')) {
      expect(flagged(`${preposition}竞品${place}，用户要手动复制`)).toBe(true);
    }
  });

  test.each(list('别人,别家,别的,多数,大多数,大部分,很多,许多,传统,常见,一般,同类'))('flags "%s Agent" opening a sentence', (word) => {
    expect(flagged(`${word}的 Agent 不支持回滚`)).toBe(true);
    expect(flagged(`${word} AI 助手不支持回滚`)).toBe(true);
  });

  test.each(list('Agent,agent,智能体,助手,框架,产品,工具,平台,方案,系统,应用,厂商,软件,架构,记忆系统'))('flags "多数%s"', (noun) => {
    expect(flagged(`Myrm 不同，因为多数${noun}都只存对话`)).toBe(true);
    expect(flagged(`在传统${noun}里需要手工拼接`)).toBe(true);
  });

  test.each(list('多数,大多数,大部分,传统,常见,一般,同类'))('flags "在%s产品"', (word) => {
    expect(flagged(`Myrm 的差别在于在${word}产品里不存在`)).toBe(true);
    expect(flagged(`Myrm 的差别在于相比${word}产品`)).toBe(true);
  });

  test.each(list('多数,大多数,大部分,很多,许多,多家'))('flags "%s开源 Agent"', (quantifier) => {
    expect(flagged(`所以${quantifier}开源 Agent 做不到`)).toBe(true);
    expect(flagged(`所以${quantifier}商业 AI 助手做不到`)).toBe(true);
    expect(flagged(`所以${quantifier}闭源产品做不到`)).toBe(true);
  });

  test.each(list('方式,做法,工作流,审查者,验证者,界面,聊天界面,熔断器,云端,部署'))('flags "传统%s"', (noun) => {
    expect(flagged(`Myrm 取代传统${noun}`)).toBe(true);
    expect(flagged(`Myrm 取代传统的${noun}`)).toBe(true);
  });

  test.each(['中心化大厂', '中心化商业', '典型 SaaS', '典型记忆系统', '典型 Agent'])('flags "%s"', (phrase) => {
    expect(flagged(`不同于${phrase}的做法`)).toBe(true);
  });

  test.each(
    list(
      '业界唯一,业界首创,业界首个,业界首款,业界首家,业界领先,业界顶尖,业界第一,业内唯一,行业领先,全球唯一,全球首创,全球首个,全球首款,全球首家,' +
        '独家,独有,独创,首创,绝无仅有,无出其右,别无二家,唯一支持,唯一提供,唯一具备,唯一实现,唯一做到,唯一一个支持,唯一一款提供',
    ),
  )('flags "%s"', (phrase) => {
    expect(flagged(`Myrm 是${phrase}的选择`)).toBe(true);
  });
});

describe('Korean competitor and generic subjects', () => {
  test.each(list('경쟁사,경쟁업체,경쟁자,경쟁 제품,경쟁제품'))('flags "%s" with a particle', (noun) => {
    for (const particle of list('는,은,들,이,가,의,들은,들이,들의,과,와,도,만')) {
      expect(flagged(`${noun}${particle} 지원하지 않습니다`)).toBe(true);
    }
  });

  test.each(list('는,가,의,들,제품'))('flags "타사%s"', (particle) => {
    expect(flagged(`타사${particle} 이렇게 합니다`)).toBe(true);
  });

  test.each(list('다른,대부분의,많은,일반적인,기존'))('flags "%s 에이전트는" opening a sentence', (word) => {
    for (const noun of list('에이전트,제품,프레임워크,도구,서비스,메모리 시스템,플랫폼,솔루션')) {
      expect(flagged(`${word} ${noun}는 되돌릴 수 없습니다`)).toBe(true);
    }
    expect(flagged(`${word} AI 에이전트들은 되돌릴 수 없습니다`)).toBe(true);
  });

  test.each(list('전통적인,기존의,기존'))('flags "%s 방식은"', (word) => {
    for (const noun of list('에이전트,제품,프레임워크,도구,서비스,플랫폼,솔루션,방식')) {
      expect(flagged(`${word} ${noun}은 되돌릴 수 없습니다`)).toBe(true);
    }
  });

  test.each(['업계 최초', '업계 유일', '업계 최고', '업계 선도', '세계 최초', '유일무이', '(독점)', '독점 기능', '독자 기술'])(
    'flags "%s"',
    (phrase) => {
      expect(flagged(`Myrm은 ${phrase}입니다`)).toBe(true);
    },
  );
});

describe('Japanese competitor and generic subjects', () => {
  test.each(['競合は', '他社は', '競合製品は', '他社ツールは', '他社のほとんど', '競合と違い', '他社にはない'])('flags "%s"', (phrase) => {
    expect(flagged(`${phrase}巻き戻せません`)).toBe(true);
  });

  test.each(list('他の,ほとんどの,多くの,従来の,一般的な'))('flags "%sエージェントは"', (word) => {
    for (const noun of list('エージェント,製品,ツール,フレームワーク,サービス,システム,プラットフォーム,アーキテクチャ,アシスタント')) {
      for (const particle of list('は,が,では')) {
        expect(flagged(`${word}${noun}${particle}巻き戻せません`)).toBe(true);
      }
    }
    expect(flagged(`${word}AIエージェントは巻き戻せません`)).toBe(true);
  });

  test.each(list('多くの,ほとんどの,大半の,一部の,従来の,一般的な,典型的な'))('flags "%s…ツールの"', (word) => {
    for (const noun of list('SaaS,構成,ワークフロー,検証者,UI,エージェント')) {
      expect(flagged(`${word}自動化${noun}では巻き戻せません`)).toBe(true);
    }
  });

  test.each(list('多くは,ほとんどは,大半は'))('flags "%s" opening a sentence or a cell', (word) => {
    expect(flagged(`${word}巻き戻せません`)).toBe(true);
    expect(flagged(`| 項目 | ${word}巻き戻せません |`)).toBe(true);
    expect(flagged(`理由です。${word}巻き戻せません`)).toBe(true);
  });

  test.each(['どこにもない', 'どこにも無い', 'どこもない', 'どこも無い'])('flags "%s"', (phrase) => {
    expect(flagged(`この機能は${phrase}`)).toBe(true);
  });

  test.each(['業界初', '業界唯一', '業界最高', '業界最先端', '世界初', '唯一無二', '他に類を見ない'])('flags "%s"', (phrase) => {
    expect(flagged(`これは${phrase}の機能です`)).toBe(true);
  });
});
