export interface President {
  id: number;
  name: string;
  term: string;
  party: string;
  imageUrl: string;
  acceptanceRate: number;
  biography: string;
  wikiUrl: string;
}

export const presidents: President[] = [
  {
    id: 1,
    name: "George Washington",
    term: "1789-1797",
    party: "Independent",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/9/95/George_Washington_by_Gilbert_Stuart%2C_1796.jpg",
    acceptanceRate: 95,
    biography: "George Washington was an American military officer, statesman, and Founding Father who served as the first president of the United States from 1789 to 1797. Appointed by the Continental Congress as commander of the Continental Army, Washington led the Patriot forces to victory in the American Revolutionary War and served as the president of the Constitutional Convention of 1787, which created the Constitution of the United States and the American federal government.",
    wikiUrl: "https://en.wikipedia.org/wiki/George_Washington"
  },
  {
    id: 2,
    name: "John Adams",
    term: "1797-1801",
    party: "Federalist",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/7/70/Official_Presidential_portrait_of_John_Adams_%28by_John_Trumbull%2C_c._1792%29.jpg",
    acceptanceRate: 88,
    biography: "John Adams was an American statesmen, attorney, diplomat, writer, and Founding Father who served as the second president of the United States from 1797 to 1801. Before his presidency, he was a leader of the American Revolution that achieved independence from Great Britain and served as the first vice president of the United States.",
    wikiUrl: "https://en.wikipedia.org/wiki/John_Adams"
  },
  {
    id: 3,
    name: "Thomas Jefferson",
    term: "1801-1809",
    party: "Democratic-Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/1e/Official_Presidential_portrait_of_Thomas_Jefferson_%28by_Rembrandt_Peale%2C_1800%29.jpg",
    acceptanceRate: 92,
    biography: "Thomas Jefferson was an American statesmen, diplomat, lawyer, architect, philosopher, and Founding Father who served as the third president of the United States from 1801 to 1809. He was the primary author of the Declaration of Independence and served as the second vice president under John Adams.",
    wikiUrl: "https://en.wikipedia.org/wiki/Thomas_Jefferson"
  },
  {
    id: 4,
    name: "James Madison",
    term: "1809-1817",
    party: "Democratic-Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/1c/James_Madison.jpg",
    acceptanceRate: 85,
    biography: "James Madison was an American statesmen, diplomat, and Founding Father who served as the fourth president of the United States from 1809 to 1817. He is hailed as the 'Father of the Constitution' for his pivotal role in drafting and promoting the Constitution of the United States and the Bill of Rights.",
    wikiUrl: "https://en.wikipedia.org/wiki/James_Madison"
  },
  {
    id: 5,
    name: "James Monroe",
    term: "1817-1825",
    party: "Democratic-Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d4/James_Monroe_White_House_portrait_1819.jpg",
    acceptanceRate: 90,
    biography: "James Monroe was an American statesmen, lawyer, diplomat, and Founding Father who served as the fifth president of the United States from 1817 to 1825. A member of the Democratic-Republican Party, Monroe was the last president of the Virginia dynasty and the Republican Generation.",
    wikiUrl: "https://en.wikipedia.org/wiki/James_Monroe"
  },
  {
    id: 6,
    name: "John Quincy Adams",
    term: "1825-1829",
    party: "Democratic-Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/15/John_Quincy_Adams_by_GPA_Healy%2C_1858.jpg",
    acceptanceRate: 82,
    biography: "John Quincy Adams was an American statesmen, politician, diplomat, lawyer, and diarist who served as the sixth president of the United States from 1825 to 1829. He previously served as the eighth United States Secretary of State from 1817 to 1825.",
    wikiUrl: "https://en.wikipedia.org/wiki/John_Quincy_Adams"
  },
  {
    id: 7,
    name: "Andrew Jackson",
    term: "1829-1837",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/4/43/Andrew_Jackson.jpg",
    acceptanceRate: 87,
    biography: "Andrew Jackson was an American lawyer, planter, general, and statesman who served as the seventh president of the United States from 1829 to 1837. Before being elected to the presidency, Jackson gained fame as a general in the United States Army and served in both houses of the U.S. Congress.",
    wikiUrl: "https://en.wikipedia.org/wiki/Andrew_Jackson"
  },
  {
    id: 8,
    name: "Martin Van Buren",
    term: "1837-1841",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/8/8a/Martin_Van_Buren_edit.jpg",
    acceptanceRate: 80,
    biography: "Martin Van Buren was an American lawyer and statesman who served as the eighth president of the United States from 1837 to 1841. A founder of the Democratic Party, he had previously served as the ninth governor of New York, the tenth United States secretary of state, and the eighth vice president of the United States.",
    wikiUrl: "https://en.wikipedia.org/wiki/Martin_Van_Buren"
  },
  {
    id: 9,
    name: "William Henry Harrison",
    term: "1841",
    party: "Whig",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/27/William_Henry_Harrison_by_James_Reid_Lambdin%2C_1835.jpg",
    acceptanceRate: 75,
    biography: "William Henry Harrison was an American military officer and politician who served as the ninth president of the United States. Harrison died just 31 days after his inauguration in 1841, and had the shortest presidency in U.S. history.",
    wikiUrl: "https://en.wikipedia.org/wiki/William_Henry_Harrison"
  },
  {
    id: 10,
    name: "John Tyler",
    term: "1841-1845",
    party: "Whig",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/2c/John_Tyler_by_George_P.A._Healy%2C_1859.jpg",
    acceptanceRate: 78,
    biography: "John Tyler was the tenth president of the United States, serving from 1841 to 1845, after briefly holding office as the tenth vice president in 1841. He was elected vice president on the 1840 Whig ticket with President William Henry Harrison, succeeding to the presidency following Harrison's death 31 days after assuming office.",
    wikiUrl: "https://en.wikipedia.org/wiki/John_Tyler"
  },
  {
    id: 11,
    name: "James K. Polk",
    term: "1845-1849",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/7/7d/James_Knox_Polk_by_GPA_Healy%2C_1858.jpg",
    acceptanceRate: 85,
    biography: "James Knox Polk was the 11th president of the United States, serving from 1845 to 1849. He previously was the 13th speaker of the House of Representatives and ninth governor of Tennessee. A protégé of Andrew Jackson, he was a member of the Democratic Party and an advocate of Jacksonian democracy.",
    wikiUrl: "https://en.wikipedia.org/wiki/James_K._Polk"
  },
  {
    id: 12,
    name: "Zachary Taylor",
    term: "1849-1850",
    party: "Whig",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/7/7d/Zachary_Taylor_restored_and_cropped.jpg",
    acceptanceRate: 82,
    biography: "Zachary Taylor was an American military leader who served as the 12th president of the United States from 1849 until his death in 1850. Taylor was a career officer in the United States Army, rising to the rank of major general and becoming a national hero as a result of his victories in the Mexican–American War.",
    wikiUrl: "https://en.wikipedia.org/wiki/Zachary_Taylor"
  },
  {
    id: 13,
    name: "Millard Fillmore",
    term: "1850-1853",
    party: "Whig",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/7/7c/Millard_Fillmore_by_Brady%2C_c1855-65.jpg",
    acceptanceRate: 75,
    biography: "Millard Fillmore was the 13th president of the United States, serving from 1850 to 1853, the last to be a member of the Whig Party while in the White House. A former member of the U.S. House of Representatives, Fillmore was elected as the 12th vice president in 1848, and succeeded to the presidency in July 1850 upon the death of U.S. President Zachary Taylor.",
    wikiUrl: "https://en.wikipedia.org/wiki/Millard_Fillmore"
  },
  {
    id: 14,
    name: "Franklin Pierce",
    term: "1853-1857",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/0/0f/Franklin_Pierce_by_GPA_Healy%2C_1858.jpg",
    acceptanceRate: 70,
    biography: "Franklin Pierce was the 14th president of the United States, serving from 1853 to 1857. A northern Democrat who believed that the abolitionist movement was a fundamental threat to the nation's unity, he alienated anti-slavery groups by supporting and signing the Kansas–Nebraska Act and enforcing the Fugitive Slave Act.",
    wikiUrl: "https://en.wikipedia.org/wiki/Franklin_Pierce"
  },
  {
    id: 15,
    name: "James Buchanan",
    term: "1857-1861",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/29/James_Buchanan_by_GPA_Healy%2C_1859.jpg",
    acceptanceRate: 65,
    biography: "James Buchanan Jr. was an American lawyer and politician who served as the 15th president of the United States from 1857 to 1861. He previously served as secretary of state from 1845 to 1849 and represented Pennsylvania in both houses of the U.S. Congress.",
    wikiUrl: "https://en.wikipedia.org/wiki/James_Buchanan"
  },
  {
    id: 16,
    name: "Abraham Lincoln",
    term: "1861-1865",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Abraham_Lincoln_O-77_matte_collodion_print.jpg",
    acceptanceRate: 95,
    biography: "Abraham Lincoln was an American lawyer and statesman who served as the 16th president of the United States from 1861 until his assassination in 1865. Lincoln led the nation through the American Civil War and succeeded in preserving the Union, abolishing slavery, bolstering the federal government, and modernizing the U.S. economy.",
    wikiUrl: "https://en.wikipedia.org/wiki/Abraham_Lincoln"
  },
  {
    id: 17,
    name: "Andrew Johnson",
    term: "1865-1869",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/e/ef/Andrew_Johnson_photo_portrait_head_and_shoulders%2C_c1870-1880-Edit1.jpg",
    acceptanceRate: 60,
    biography: "Andrew Johnson was the 17th president of the United States, serving from 1865 to 1869. He assumed the presidency as he was vice president at the time of the assassination of Abraham Lincoln. Johnson was a Democrat who ran with Lincoln on the National Union ticket, coming to office as the Civil War concluded.",
    wikiUrl: "https://en.wikipedia.org/wiki/Andrew_Johnson"
  },
  {
    id: 18,
    name: "Ulysses S. Grant",
    term: "1869-1877",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/a/a1/Ulysses_S._Grant_1870-1880.jpg",
    acceptanceRate: 85,
    biography: "Ulysses S. Grant was an American military officer and politician who served as the 18th president of the United States from 1869 to 1877. As Commanding General, he led the Union Army to victory in the American Civil War in 1865 and thereafter briefly served as Secretary of War.",
    wikiUrl: "https://en.wikipedia.org/wiki/Ulysses_S._Grant"
  },
  {
    id: 19,
    name: "Rutherford B. Hayes",
    term: "1877-1881",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/1f/Rutherford_B._Hayes_-_Brady-Handy.jpg",
    acceptanceRate: 75,
    biography: "Rutherford Birchard Hayes was the 19th president of the United States, serving from 1877 to 1881. He was a lawyer and politician who served as the 29th governor of Ohio and as a U.S. representative from Ohio.",
    wikiUrl: "https://en.wikipedia.org/wiki/Rutherford_B._Hayes"
  },
  {
    id: 20,
    name: "James A. Garfield",
    term: "1881",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/2f/James_Abram_Garfield%2C_photo_portrait_seated.jpg",
    acceptanceRate: 80,
    biography: "James Abram Garfield was the 20th president of the United States, serving from March 4, 1881, until his death six months later, two months after he was shot by an assassin. A lawyer and Civil War general, he served nine terms in the United States House of Representatives and is the only sitting member of the House to be elected president.",
    wikiUrl: "https://en.wikipedia.org/wiki/James_A._Garfield"
  },
  {
    id: 21,
    name: "Chester A. Arthur",
    term: "1881-1885",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/0/0c/Chester_Alan_Arthur.jpg",
    acceptanceRate: 72,
    biography: "Chester Alan Arthur was an American lawyer and politician who served as the 21st president of the United States from 1881 to 1885. Previously the 20th vice president, he succeeded to the presidency upon the death of President James A. Garfield in September 1881, two months after Garfield was shot by an assassin.",
    wikiUrl: "https://en.wikipedia.org/wiki/Chester_A._Arthur"
  },
  {
    id: 22,
    name: "Grover Cleveland",
    term: "1885-1889",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/f/f3/Grover_Cleveland_-_NARA_-_518139.jpg",
    acceptanceRate: 78,
    biography: "Stephen Grover Cleveland was an American lawyer and politician who served as the 22nd and 24th president of the United States from 1885 to 1889 and from 1893 to 1897. Cleveland is the only president in American history to serve two non-consecutive terms in office.",
    wikiUrl: "https://en.wikipedia.org/wiki/Grover_Cleveland"
  },
  {
    id: 23,
    name: "Benjamin Harrison",
    term: "1889-1893",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/5/5d/Benjamin_Harrison%2C_President_of_the_United_States.jpg",
    acceptanceRate: 75,
    biography: "Benjamin Harrison was an American lawyer and politician who served as the 23rd president of the United States from 1889 to 1893. He was a member of the Harrison family of Virginia—a grandson of the ninth president, William Henry Harrison, and a great-grandson of Benjamin Harrison V, a founding father.",
    wikiUrl: "https://en.wikipedia.org/wiki/Benjamin_Harrison"
  },
  {
    id: 24,
    name: "Grover Cleveland",
    term: "1893-1897",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/f/f3/Grover_Cleveland_-_NARA_-_518139.jpg",
    acceptanceRate: 78,
    biography: "Stephen Grover Cleveland was an American lawyer and politician who served as the 22nd and 24th president of the United States from 1885 to 1889 and from 1893 to 1897. Cleveland is the only president in American history to serve two non-consecutive terms in office.",
    wikiUrl: "https://en.wikipedia.org/wiki/Grover_Cleveland"
  },
  {
    id: 25,
    name: "William McKinley",
    term: "1897-1901",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/4/42/William_McKinley_by_Courtney_Art_Studio%2C_1896.jpg",
    acceptanceRate: 85,
    biography: "William McKinley was the 25th president of the United States, serving from 1897 until his assassination in 1901. As a politician, he led a realignment that made his Republican Party largely dominant in the industrial states and nationwide until the 1930s.",
    wikiUrl: "https://en.wikipedia.org/wiki/William_McKinley"
  },
  {
    id: 26,
    name: "Theodore Roosevelt",
    term: "1901-1909",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/4/42/Theodore_Roosevelt_by_George_Gardner_Rockwood%2C_1903.jpg",
    acceptanceRate: 90,
    biography: "Theodore Roosevelt Jr., often referred to as Teddy or his initials T. R., was an American politician, statesman, conservationist, naturalist, historian, and writer who served as the 26th president of the United States from 1901 to 1909.",
    wikiUrl: "https://en.wikipedia.org/wiki/Theodore_Roosevelt"
  },
  {
    id: 27,
    name: "William Howard Taft",
    term: "1909-1913",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/4/44/William_Howard_Taft_by_Harris_%26_Ewing.jpg",
    acceptanceRate: 80,
    biography: "William Howard Taft was the 27th president of the United States and the tenth chief justice of the United States, the only person to have held both offices. Taft was elected president in 1908, the chosen successor of Theodore Roosevelt, but was defeated for reelection by Woodrow Wilson in 1912 after Roosevelt split the Republican vote by running as a third-party candidate.",
    wikiUrl: "https://en.wikipedia.org/wiki/William_Howard_Taft"
  },
  {
    id: 28,
    name: "Woodrow Wilson",
    term: "1913-1921",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/1c/President_Woodrow_Wilson_portrait_December_2_1912.jpg",
    acceptanceRate: 85,
    biography: "Thomas Woodrow Wilson was an American politician and academic who served as the 28th president of the United States from 1913 to 1921. A member of the Democratic Party, Wilson served as the president of Princeton University and as the 34th governor of New Jersey before winning the 1912 presidential election.",
    wikiUrl: "https://en.wikipedia.org/wiki/Woodrow_Wilson"
  },
  {
    id: 29,
    name: "Warren G. Harding",
    term: "1921-1923",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/5/5d/Warren_G_Harding-Harris_%26_Ewing.jpg",
    acceptanceRate: 70,
    biography: "Warren Gamaliel Harding was the 29th president of the United States, serving from 1921 until his death in 1923. A member of the Republican Party, he was one of the most popular U.S. presidents to that point.",
    wikiUrl: "https://en.wikipedia.org/wiki/Warren_G._Harding"
  },
  {
    id: 30,
    name: "Calvin Coolidge",
    term: "1923-1929",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/4/4e/Calvin_Coolidge_cph.3g10777.jpg",
    acceptanceRate: 75,
    biography: "Calvin Coolidge was an American attorney and politician who served as the 30th president of the United States from 1923 to 1929. Born in Vermont, Coolidge was a Republican lawyer from New England who climbed up the ladder of Massachusetts state politics, eventually becoming the 48th governor of Massachusetts.",
    wikiUrl: "https://en.wikipedia.org/wiki/Calvin_Coolidge"
  },
  {
    id: 31,
    name: "Herbert Hoover",
    term: "1929-1933",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/5/51/Herbert_Hoover_by_Harris_%26_Ewing.jpg",
    acceptanceRate: 65,
    biography: "Herbert Clark Hoover was an American politician and engineer who served as the 31st president of the United States from 1929 to 1933. A member of the Republican Party, he held office during the onset of the Great Depression.",
    wikiUrl: "https://en.wikipedia.org/wiki/Herbert_Hoover"
  },
  {
    id: 32,
    name: "Franklin D. Roosevelt",
    term: "1933-1945",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/4/42/FDR_in_1933.jpg",
    acceptanceRate: 95,
    biography: "Franklin Delano Roosevelt, often referred to by his initials FDR, was an American politician and attorney who served as the 32nd president of the United States from 1933 until his death in 1945. A member of the Democratic Party, he won a record four presidential elections and became a central figure in world events during the first half of the 20th century.",
    wikiUrl: "https://en.wikipedia.org/wiki/Franklin_D._Roosevelt"
  },
  {
    id: 33,
    name: "Harry S. Truman",
    term: "1945-1953",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/3/39/Harry_S._Truman_by_Harris_%26_Ewing%2C_c._1945.jpg",
    acceptanceRate: 85,
    biography: "Harry S. Truman was the 33rd president of the United States, serving from 1945 to 1953. A lifetime member of the Democratic Party, he previously served as a U.S. senator from the state of Missouri from 1935 to 1945. He was chosen as incumbent president Franklin D. Roosevelt's running mate for the 1944 Democratic National Convention.",
    wikiUrl: "https://en.wikipedia.org/wiki/Harry_S._Truman"
  },
  {
    id: 34,
    name: "Dwight D. Eisenhower",
    term: "1953-1961",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/6/63/Dwight_D._Eisenhower%2C_official_photo_portrait%2C_May_29%2C_1959.jpg",
    acceptanceRate: 90,
    biography: "Dwight David 'Ike' Eisenhower was an American military officer and statesman who served as the 34th president of the United States from 1953 to 1961. During World War II, he served as Supreme Commander of the Allied Expeditionary Force in Europe and achieved the five-star rank of General of the Army.",
    wikiUrl: "https://en.wikipedia.org/wiki/Dwight_D._Eisenhower"
  },
  {
    id: 35,
    name: "John F. Kennedy",
    term: "1961-1963",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/12/John_F._Kennedy%2C_White_House_color_photo_portrait.jpg",
    acceptanceRate: 88,
    biography: "John Fitzgerald Kennedy, often referred to by his initials JFK, was an American politician who served as the 35th president of the United States from 1961 until his assassination in 1963. Kennedy served at the height of the Cold War, and the majority of his work as president concerned relations with the Soviet Union and Cuba.",
    wikiUrl: "https://en.wikipedia.org/wiki/John_F._Kennedy"
  },
  {
    id: 36,
    name: "Lyndon B. Johnson",
    term: "1963-1969",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/5/5f/37_Lyndon_Johnson_3x4.jpg",
    acceptanceRate: 82,
    biography: "Lyndon Baines Johnson, often referred to by his initials LBJ, was an American politician who served as the 36th president of the United States from 1963 to 1969. He had previously served as the 37th vice president from 1961 to 1963 under President John F. Kennedy.",
    wikiUrl: "https://en.wikipedia.org/wiki/Lyndon_B._Johnson"
  },
  {
    id: 37,
    name: "Richard Nixon",
    term: "1969-1974",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/2c/Richard_Nixon_presidential_portrait.jpg",
    acceptanceRate: 70,
    biography: "Richard Milhous Nixon was the 37th president of the United States, serving from 1969 to 1974. A member of the Republican Party, he previously served as a representative and senator from California and was the 36th vice president from 1953 to 1961 under President Dwight D. Eisenhower.",
    wikiUrl: "https://en.wikipedia.org/wiki/Richard_Nixon"
  },
  {
    id: 38,
    name: "Gerald Ford",
    term: "1974-1977",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d4/Gerald_Ford_presidential_portrait.jpg",
    acceptanceRate: 75,
    biography: "Gerald Rudolph Ford Jr. was an American politician who served as the 38th president of the United States from 1974 to 1977. He previously served as the 40th vice president from 1973 to 1974 under President Richard Nixon, and was the only president never to have been elected to the office of president or vice president.",
    wikiUrl: "https://en.wikipedia.org/wiki/Gerald_Ford"
  },
  {
    id: 39,
    name: "Jimmy Carter",
    term: "1977-1981",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/5/5a/JimmyCarterPortrait2.jpg",
    acceptanceRate: 78,
    biography: "James Earl Carter Jr. is an American politician and humanitarian who served as the 39th president of the United States from 1977 to 1981. A member of the Democratic Party, he previously served as the 76th governor of Georgia from 1971 to 1975 and as a Georgia state senator from 1963 to 1967.",
    wikiUrl: "https://en.wikipedia.org/wiki/Jimmy_Carter"
  },
  {
    id: 40,
    name: "Ronald Reagan",
    term: "1981-1989",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/16/Official_Portrait_of_President_Reagan_1981.jpg",
    acceptanceRate: 85,
    biography: "Ronald Wilson Reagan was an American politician and actor who served as the 40th president of the United States from 1981 to 1989. A member of the Republican Party, he previously served as the 33rd governor of California from 1967 to 1975 and as president of the Screen Actors Guild from 1947 to 1952 and from 1959 to 1960.",
    wikiUrl: "https://en.wikipedia.org/wiki/Ronald_Reagan"
  },
  {
    id: 41,
    name: "George H. W. Bush",
    term: "1989-1993",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/9/9b/George_H._W._Bush%2C_President_of_the_United_States%2C_1989_official_portrait.jpg",
    acceptanceRate: 80,
    biography: "George Herbert Walker Bush was an American politician, diplomat, and businessman who served as the 41st president of the United States from 1989 to 1993. A member of the Republican Party, he previously served as the 43rd vice president from 1981 to 1989 under Ronald Reagan.",
    wikiUrl: "https://en.wikipedia.org/wiki/George_H._W._Bush"
  },
  {
    id: 42,
    name: "Bill Clinton",
    term: "1993-2001",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d3/Bill_Clinton.jpg",
    acceptanceRate: 82,
    biography: "William Jefferson Clinton is an American politician who served as the 42nd president of the United States from 1993 to 2001. A member of the Democratic Party, he previously served as governor of Arkansas from 1979 to 1981 and again from 1983 to 1992, and as attorney general of Arkansas from 1977 to 1979.",
    wikiUrl: "https://en.wikipedia.org/wiki/Bill_Clinton"
  },
  {
    id: 43,
    name: "George W. Bush",
    term: "2001-2009",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d4/George-W-Bush.jpeg",
    acceptanceRate: 75,
    biography: "George Walker Bush is an American politician and businessman who served as the 43rd president of the United States from 2001 to 2009. A member of the Republican Party, he previously served as the 46th governor of Texas from 1995 to 2000.",
    wikiUrl: "https://en.wikipedia.org/wiki/George_W._Bush"
  },
  {
    id: 44,
    name: "Barack Obama",
    term: "2009-2017",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/8/8d/President_Barack_Obama.jpg",
    acceptanceRate: 88,
    biography: "Barack Hussein Obama II is an American politician who served as the 44th president of the United States from 2009 to 2017. A member of the Democratic Party, Obama was the first African-American president of the United States.",
    wikiUrl: "https://en.wikipedia.org/wiki/Barack_Obama"
  },
  {
    id: 45,
    name: "Donald Trump",
    term: "2017-2021, 2024-Present",
    party: "Republican",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/5/56/Donald_Trump_official_portrait.jpg",
    acceptanceRate: 45,
    biography: "Donald John Trump is an American politician, media personality, and businessman who served as the 45th president of the United States from 2017 to 2021. Trump received a Bachelor of Science in economics from the Wharton School of the University of Pennsylvania in 1968.",
    wikiUrl: "https://en.wikipedia.org/wiki/Donald_Trump"
  },
  {
    id: 46,
    name: "Joe Biden",
    term: "2021-2025",
    party: "Democratic",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/6/68/Joe_Biden_presidential_portrait.jpg",
    acceptanceRate: 85,
    biography: "Joseph Robinette Biden Jr. is an American politician who is the 46th and current president of the United States. A member of the Democratic Party, he previously served as the 47th vice president from 2009 to 2017 under President Barack Obama and represented Delaware in the United States Senate from 1973 to 2009.",
    wikiUrl: "https://en.wikipedia.org/wiki/Joe_Biden"
  }
]; 