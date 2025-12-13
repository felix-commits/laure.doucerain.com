import PocketBase from 'https://esm.sh/pocketbase@latest'

const pb = new PocketBase(Deno.env.get('PB_URL'))
await pb.admins.authWithPassword(Deno.env.get('PB_ACCOUNT'), Deno.env.get('PB_PASSWORD'))

async function run() {
  const images = await pb.collection('photos').getFullList({
    sort: '-created',
  })

  const result = images.map(image => ({
    url: `${Deno.env.get('R2_URL')}/${image.collectionId}/${image.id}/${image.image}`,
    ...image,
  }))

  await Deno.writeTextFile('src/data/images.json', JSON.stringify(result, null, 2))

  console.log(`Fetched ${result.length} images from PocketBase`)
}

await run()
