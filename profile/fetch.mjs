import {writeFile,mkdir,readFile} from 'node:fs/promises';
const token=process.env.GITHUB_TOKEN;
if(!token){console.log('GITHUB_TOKEN missing; keeping existing data.');process.exit(0)}
const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url)));
const query=`query($login:String!){user(login:$login){name login followers{totalCount} repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,orderBy:{field:STARGAZERS,direction:DESC}){totalCount nodes{name description url stargazerCount pushedAt defaultBranchRef{target{... on Commit{oid committedDate}}} primaryLanguage{name color} languages(first:20,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}} contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
const res=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:`bearer ${token}`,'Content-Type':'application/json','User-Agent':'profile-cards'},body:JSON.stringify({query,variables:{login:username}})});
if(!res.ok)throw Error(`GitHub HTTP ${res.status}`);const data=await res.json();if(data.errors||!data.data?.user)throw Error(JSON.stringify(data.errors||'Missing user'));
await mkdir(new URL('./data/',import.meta.url),{recursive:true});await writeFile(new URL('./data/github.json',import.meta.url),JSON.stringify(data.data.user,null,2)+'\n');
