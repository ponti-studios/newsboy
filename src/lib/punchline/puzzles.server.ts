import type { PunchlinePuzzle } from "./types";

/** A starter set, served in order, one a day. Each has a single solution from its clue. */
export const PUZZLES: readonly PunchlinePuzzle[] = [
  {
    quip: "If the crew must smash a barrel for the curtain call, I'd say break a keg.",
    cipher: "QB FJD LZDO GHIF IGSIJ S WSZZDP BVZ FJD LHZFSQU LSPP, Q'K ISX WZDSR S RDY.",
    clue: { cipher: "X", plain: "Y" },
  },
  {
    quip: "If a grandma finished every tall tale and every knitting spool, I'd say the whole nine yarns.",
    cipher:
      "JD V PGVFHWV DJFJETOH OCOGQ NVRR NVRO VFH OCOGQ MFJNNJFP EULLR, J'H EVQ NTO YTLRO FJFO QVGFE.",
    clue: { cipher: "J", plain: "I" },
  },
  {
    quip: "If market stalls were overflowing with cheap limes, I'd say a lime a dozen.",
    cipher: "UJ TVMZLR NRVKKN YLML SHLMJKSYUOW YURQ DQLVX KUTLN, U'P NVC V KUTL V PSBLO.",
    clue: { cipher: "C", plain: "Y" },
  },
  {
    quip: "If I'm harvesting beets near the hedges to dodge a direct answer, I'd say beet around the bush.",
    cipher:
      "KW K'F XJVRYZIKAE TYYIZ AYJV IXY XYHEYZ IS HSHEY J HKVYQI JAZLYV, K'H ZJG TYYI JVSCAH IXY TCZX.",
    clue: { cipher: "G", plain: "Y" },
  },
  {
    quip: "If I blurt out the ending and hog the praise, I'd say steal your wonder.",
    cipher: "YW Y QEDUX JDX XZC CMVYMB OMV ZJB XZC TUOYLC, Y'V LOR LXCOE RJDU IJMVCU.",
    clue: { cipher: "I", plain: "W" },
  },
  {
    quip: "If you're coloring a cartoon and want it furious, I'd say paint the toon red.",
    cipher: "ON XLB'HY ALCLHOVI K AKHQLLV KVT DKVQ OQ NBHOLBZ, O'T ZKX EKOVQ QSY QLLV HYT.",
    clue: { cipher: "D", plain: "W" },
  },
  {
    quip: "If your vet forces you to feed greasy medicine to a pet, I'd say a butter pill to swallow.",
    cipher:
      "RE TZCY JNQ EZYLNH TZC QZ ENNP SYNFHT KNPRLRAN QZ F UNQ, R'P HFT F DCQQNY UROO QZ HXFOOZX.",
    clue: { cipher: "D", plain: "B" },
  },
  {
    quip: "If the roast tasted herbal as the party sped by, I'd say thyme flies when you're having fun.",
    cipher:
      "BD YOG HTFJY YFJYGM OGHZFS FJ YOG KFHYR JKGM ZR, B'M JFR YORXG DSBGJ NOGA RTL'HG OFUBAW DLA.",
    clue: { cipher: "U", plain: "V" },
  },
  {
    quip: "If the boat glided with no problems but everyone was sick, I'd say smooth ailing.",
    cipher: "HO GVB KEMG NUHLBL ZHGV AE DJEKUBPC KYG BXBJQEAB ZMC CHFT, H'L CMQ CPEEGV MHUHAN.",
    clue: { cipher: "H", plain: "I" },
  },
  {
    quip: "If the storm left my town intact and I kept my wits, I'd say sane and sound.",
    cipher: "EQ DPG FDCTH OGQD HX DCJZ EZDLKD LZN E UGAD HX JEDF, E'N FLX FLZG LZN FCRZN.",
    clue: { cipher: "E", plain: "I" },
  },
  {
    quip: "If you're stuck on a wandering ice pan and resisting the current, I'd say go with the floe.",
    cipher:
      "JX PMG'DH WQGAI MB O VOBTHDJBE JAH ZOB OBT DHWJWQJBE QUH AGDDHBQ, J'T WOP EM VJQU QUH XFMH.",
    clue: { cipher: "Z", plain: "P" },
  },
  {
    quip: "When the rafters fall and light exposes the mess, I guess spill the beams.",
    cipher: "RWKT LWK QFHLKQU HFPP FTJ PDVWL KBGXUKU LWK ZKUU, D VOKUU UGDPP LWK SKFZU.",
    clue: { cipher: "J", plain: "D" },
  },
  {
    quip: "If you're walking on a sheet of frozen tins and it's risky, I'd say on tin ice.",
    cipher: "MG QXK'FU BVZAMIN XI V PEUUR XG GFXCUI RMIP VIS MR'P FMPAQ, M'S PVQ XI RMI MHU.",
    clue: { cipher: "B", plain: "W" },
  },
  {
    quip: "If my alarm is hidden but painfully loud, I'd say a blaring in disguise.",
    cipher: "NU VQ FCFXV NI DNOORA EJY HFNAUJCCQ CZJO, N'O IFQ F ECFXNAB NA ONIBJNIR.",
    clue: { cipher: "N", plain: "I" },
  },
  {
    quip: "If you long for the quiet hours to study or write, I'd say yearning the midnight oil.",
    cipher: "MG CEK WEZY GED SBX FKMXS BEKDJ SE JSKRC ED LDMSX, M'R JUC CXUDZMZY SBX PMRZMYBS EMW.",
    clue: { cipher: "M", plain: "I" },
  },
  {
    quip: "If you spread glue on everyone's snacks, I'd say a paste of your own medicine.",
    cipher: "QW DZT RAXKEN OYTK ZB KGKXDZBK'R RBEMPR, Q'N RED E AERVK ZW DZTX ZJB UKNQMQBK.",
    clue: { cipher: "O", plain: "G" },
  },
  {
    quip: "If someone offered a small horse to buy my quiet musings, I'd say a pony for your thoughts.",
    cipher:
      "GK HTZPTSP TKKPBPO Q HZQCC YTBHP LT NIF ZF RIGPL ZIHGSXH, G'O HQF Q VTSF KTB FTIB LYTIXYLH.",
    clue: { cipher: "G", plain: "I" },
  },
  {
    quip: "If you yell at a whistling teapot thinking it's a dog, I'd say barking up the wrong tea.",
    cipher:
      "LQ XCG XWDD OM O FBLNMDLRT MWOSCM MBLRULRT LM'N O ECT, L'E NOX AOVULRT GS MBW FVCRT MWO.",
    clue: { cipher: "A", plain: "B" },
  },
  {
    quip: "If a brewer shows a tiny barley bit and a chef warns to doubt claims, I'd say a grain of malt.",
    cipher:
      "WX N DSBTBS JMVTJ N AWOP DNSEBP DWA NOK N UMBX TNSOJ AV KVLDA UENWYJ, W'K JNP N HSNWO VX YNEA.",
    clue: { cipher: "N", plain: "A" },
  },
  {
    quip: "If the transplant took a limb and the pub lost its beer, I'd say cost an arm and a keg.",
    cipher:
      "US HTN HZBJKVABJH HRRE B AUXF BJC HTN VQF ARKH UHK FNNZ, U'C KBO GRKH BJ BZX BJC B ENY.",
    clue: { cipher: "O", plain: "Y" },
  },
];
